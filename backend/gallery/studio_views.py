import json
from zoneinfo import ZoneInfo

from django.conf import settings
from django.core.exceptions import (
    ObjectDoesNotExist,
    RequestDataTooBig,
    ValidationError,
)
from django.db import DatabaseError, transaction
from django.db.models import F
from django.http import Http404, HttpResponse, JsonResponse
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.debug import sensitive_post_parameters, sensitive_variables
from django.views.decorators.http import require_GET, require_POST, require_safe

from .models import Artwork, Gallery
from .studio_actions import assets, check_owner, command
from .studio_auth import Problem, auth_action, principal
from .studio_layout import initial, preview
from .studio_models import Artist, Studio, StudioImage, Visit
from .studio_state import dashboard
from .views import active_period


@never_cache
@require_GET
def state(request):
    role, artist = principal(request)
    return JsonResponse(
        {
            "csrf": get_token(request),
            "lab": settings.SETTINGS_MODULE == "config.settings_lab",
            "state": dashboard(request, role, artist) if role != "guest" else None,
        }
    )


@never_cache
@require_POST
@csrf_protect
@sensitive_post_parameters()
@sensitive_variables()
def action(request, action):
    try:
        if request.content_type == "multipart/form-data":
            data = json.loads(request.POST["data"])
        elif request.content_type == "application/json":
            data = json.loads(request.body)
        else:
            raise ValueError
        if not isinstance(data, dict):
            raise TypeError
        if action in ("issue", "verify", "logout", "logout-all"):
            auth_action(request, action, data)
            return JsonResponse({})
        return JsonResponse(command(request, action, data, request.FILES.get("file")))
    except Problem as e:
        return JsonResponse({"error": e.message}, status=e.status)
    except ObjectDoesNotExist:
        return JsonResponse({"error": "مورد در دسترس نیست."}, status=404)
    except DatabaseError:
        return JsonResponse(
            {
                "error": "تداخل در ثبت داده‌ها. نشانی، ظرفیت و زمان قرارداد را بررسی کنید."
            },
            status=409,
        )
    except (
        ValidationError,
        ValueError,
        TypeError,
        KeyError,
        AttributeError,
        OverflowError,
        RecursionError,
        RequestDataTooBig,
    ):
        return JsonResponse(
            {"error": "تصویر، اندازه، قالب یا مقادیر ورودی معتبر نیست."}, status=400
        )


def document(request, gid):
    role, artist = principal(request)
    if role == "guest":
        raise Http404
    g = get_object_or_404(Gallery, pk=gid)
    st = getattr(g, "studio", None)
    if not st:
        if artist:
            raise Http404
        st = Studio(gallery=g, draft=initial(g))
    try:
        check_owner(st, artist)
    except Problem:
        raise Http404
    return st


@never_cache
@require_GET
def editor(request, gid):
    st = document(request, gid)
    return JsonResponse({"revision": st.revision, "doc": st.draft})


@never_cache
@require_safe
def private_preview(request, gid):
    try:
        st = document(request, gid)
        if request.method == "HEAD":
            # Recheck the current session and ownership without rebuilding the scene.
            return HttpResponse(content_type="application/json")
        return JsonResponse(preview(st))
    except (Problem, ValidationError):
        return JsonResponse({"error": "چیدمان نامعتبر است."}, status=409)


@never_cache
@require_GET
def avatar(request, aid):
    role, artist = principal(request)
    if role != "admin" and (not artist or artist.pk != aid):
        raise Http404
    return HttpResponse(
        bytes(get_object_or_404(Artist, pk=aid).avatar), content_type="image/webp"
    )


@never_cache
@require_GET
def private_image(request, gid, key):
    st = document(request, gid)
    if key not in assets(st.draft):
        raise Http404
    if key.startswith("original-"):
        a = get_object_or_404(Artwork, pk=key[9:])
        if hasattr(a, "private_image"):
            blob = bytes(a.private_image.content)
        else:
            from .admin_forms import normalize_artwork_image

            try:
                with a.image.open("rb") as file:
                    blob = normalize_artwork_image(file).read()
            except (OSError, ValidationError):
                raise Http404
    else:
        blob = bytes(get_object_or_404(StudioImage, studio=st, pk=key).content)
    return HttpResponse(blob, content_type="image/webp")


@never_cache
@require_POST
@csrf_protect
@transaction.atomic
def visit(request, slug):
    g = visit_gallery(slug, request.GET.get("demo") == "1")
    day = timezone.now().astimezone(ZoneInfo("Asia/Tehran")).date()
    name = f"visit-{g.pk}"
    if request.session.get(name) != day.isoformat():
        increment_visit(g, day)
        request.session[name] = day.isoformat()
    return HttpResponse(status=204)


def visit_gallery(slug, demo):
    from .mini_layout import V1

    if (
        slug in {"sample-" + style for style in V1["styles"]}
        and demo
    ):
        g = get_object_or_404(Gallery, role="template", template__slug=slug[7:] + "-v1")
    else:
        g = get_object_or_404(Gallery, slug=slug, is_published=True)
    if g.role == "commercial":
        active_period(g)
    return g


def increment_visit(gallery, day):
    row, _ = Visit.objects.get_or_create(gallery=gallery, day=day)
    Visit.objects.filter(pk=row.pk).update(count=F("count") + 1)
