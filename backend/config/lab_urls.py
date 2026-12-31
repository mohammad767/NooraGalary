from django.conf import settings
from django.core import mail
from django.http import Http404, HttpResponse
from django.urls import path
from django.utils.html import format_html, format_html_join
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET
from django.views.static import serve

from .lab_gmail import gmail_enabled
from .urls import urlpatterns as project_urls

DIST = settings.BASE_DIR.parent / "frontend" / "dist"


@never_cache
@require_GET
def mailbox(request):
    if (
        gmail_enabled()
        or request.META.get("REMOTE_ADDR") != "127.0.0.1"
        or request.get_host().split(":")[0] not in {"127.0.0.1", "localhost"}
        or request.headers.get("Sec-Fetch-Site") not in {None, "none", "same-origin"}
    ):
        raise Http404
    items = format_html_join(
        "",
        "<article><b dir=ltr>{}</b><p>{}</p></article>",
        ((m.to[0], m.body) for m in reversed(getattr(mail, "outbox", [])[-25:])),
    )
    return HttpResponse(
        format_html(
            '<!doctype html><meta charset=utf-8><meta name="viewport" content="width=device-width">'
            '<title>صندوق آزمایشی نورا</title><body dir=rtl style="font:18px/2 Tahoma;background:#f8f5ef;'
            'color:#123c33;margin:5%"><h1>صندوق آزمایشی نورا</h1><a href="">دریافت پیام‌ها</a>'
            "<style>article{{background:white;padding:18px;border-radius:12px;margin:12px 0}}</style>{}</body>",
            items or "هنوز پیامی دریافت نشده است.",
        )
    )


def serve_index(request, role):
    return serve(request, "index.html", document_root=DIST)


@never_cache
def probe(request):
    return HttpResponse(getattr(settings, "STUDIO_INSTANCE", ""))


urlpatterns = [
    *project_urls,
    path("lab-probe/", probe),
    path("lab-mail/", mailbox),
    path("dashboard/<slug:role>", serve_index),
    path("dashboard/<slug:role>/", serve_index),
    path("", serve, {"document_root": DIST, "path": "index.html"}),
    path("media/<path:path>", serve, {"document_root": settings.MEDIA_ROOT}),
    path("<path:path>", serve, {"document_root": DIST}),
]
