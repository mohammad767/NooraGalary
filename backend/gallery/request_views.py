"""Same-origin, write-only public intake. No search by contact or reference."""
import json
import re
from datetime import date, timedelta
from uuid import UUID

from django.core.exceptions import RequestDataTooBig, ValidationError
from django.core.validators import validate_email
from django.db import DatabaseError, transaction
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.utils import timezone
from django.utils.crypto import salted_hmac
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_GET, require_POST

from .mini_layout import V1
from .models import RentalPlan, RentalRequest, RequestLimit

WINDOW = timedelta(minutes=10)
MAX_ATTEMPTS = 10
MAX_BYTES = 8192
DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")


@never_cache
@require_GET
def request_token(request):
    return JsonResponse({"token": get_token(request)})


@transaction.atomic
def accept_attempt(address):
    # Do not trust client-provided forwarding headers or retain raw IPs.
    key = salted_hmac("mini-request", address, algorithm="sha256").hexdigest()
    now = timezone.now()
    RequestLimit.objects.filter(since__lt=now - timedelta(days=1)).delete()
    bucket, _ = RequestLimit.objects.select_for_update().get_or_create(
        source=key, defaults={"since": now},
    )
    if bucket.since <= now - WINDOW:
        bucket.since, bucket.attempts = now, 0
    if bucket.attempts >= MAX_ATTEMPTS:
        return False
    bucket.attempts += 1
    bucket.save()
    return True


def offerings():
    return RentalPlan.objects.filter(
        is_active=True, template__is_orderable=True,
        template__layout__mini_layout__style__in=V1["styles"],
        capacity__range=(1, 5), duration__range=(timedelta(days=1), timedelta(days=3650)),
    ).select_related("template__layout__mini_layout").order_by("duration", "capacity", "pk")


def offer(plan):
    return dict(id=plan.pk, style=plan.template.layout.mini_layout.style,
                days=plan.duration.days, capacity=plan.capacity, price=plan.price_toman)


@never_cache
@require_GET
def request_plans(request):
    return JsonResponse({"plans": [offer(p) for p in offerings()
                                  if not (p.duration.seconds or p.duration.microseconds)
                                  and p.capacity <= p.template.capacity]})


def parse_submission(data):
    fields = {"submission", "name", "contact", "offer",
              "proposed_start", "notes"}
    if not isinstance(data, dict) or data.keys() - fields:
        raise ValueError

    def text(key, limit):
        value = data.get(key, "")
        if not isinstance(value, str) or len(value) > limit or "\0" in value:
            raise ValueError
        value.encode("utf-8")
        return value.strip()

    token = UUID(text("submission", 36))
    contact = text("contact", 254).translate(DIGITS)
    if "@" in contact:
        validate_email(contact)
        if "." not in contact.split("@")[-1]:
            raise ValueError
    else:
        contact = re.sub(r"[ ()-]", "", contact)
        if not re.fullmatch(r"09[0-9]{9}|\+[1-9][0-9]{7,14}", contact):
            raise ValueError
    chosen = data.get("offer")
    if (token.version != 4 or not isinstance(chosen, dict)
            or any(type(chosen.get(k)) is not int for k in ("id", "price", "capacity", "days"))
            or not 0 < chosen["id"] <= 2**63 - 1):
        raise ValueError
    plan = offerings().select_for_update().filter(pk=chosen["id"]).first()
    if (not plan or chosen != offer(plan) or plan.capacity > plan.template.capacity
            or plan.duration != timedelta(days=plan.duration.days)):
        raise ValueError
    proposed = text("proposed_start", 10)
    if proposed and not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", proposed):
        raise ValueError
    values = dict(name=text("name", 100), contact=contact, style=plan.template.layout.mini_layout.style,
                  plan_id=plan.pk, offered_price=plan.price_toman,
                  artwork_count=plan.capacity, duration_days=plan.duration.days,
                  proposed_start=date.fromisoformat(proposed) if proposed else None, notes=text("notes", 1000))
    RentalRequest(submission=token, **values).full_clean(validate_unique=False, validate_constraints=False)
    return token, values


@never_cache
@require_POST
@csrf_protect
def submit_request(request):
    if request.content_type != "application/json":
        return JsonResponse({"error": "json_required"}, status=415)
    try:
        if not accept_attempt(request.META.get("REMOTE_ADDR", "")):
            return JsonResponse({"error": "limit"}, status=429, headers={"Retry-After": "600"})
        if int(request.META.get("CONTENT_LENGTH") or "0") > MAX_BYTES or len(request.body) > MAX_BYTES:
            return JsonResponse({"error": "too_large"}, status=413)
        with transaction.atomic():
            token, values = parse_submission(json.loads(request.body.decode("utf-8")))
            record, created = RentalRequest.objects.get_or_create(submission=token, defaults=values)
            if not created and any(getattr(record, field) != value for field, value in values.items()):
                return JsonResponse({"error": "conflict"}, status=409)
        return JsonResponse({"reference": str(record.reference)}, status=201 if created else 200)
    except (ValidationError, ValueError, RecursionError, RequestDataTooBig):
        return JsonResponse({"error": "invalid"}, status=400)
    except DatabaseError:
        return JsonResponse({"error": "unavailable"}, status=503)
