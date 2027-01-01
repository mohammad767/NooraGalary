"""Passwordless artist accounts. Never authenticate an existing Django user by email."""

import secrets
from datetime import timedelta
from uuid import uuid4

from django.conf import settings
from django.contrib.auth import get_user_model, login, logout
from django.core.mail import send_mail
from django.core.validators import validate_email
from django.db import transaction
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from django.views.decorators.debug import sensitive_variables

from .studio_models import Artist, Challenge, SendWindow


class Problem(Exception):
    def __init__(self, message="اطلاعات وارد شده معتبر نیست.", status=400):
        self.message = message
        self.status = status


def require(condition, message="اطلاعات وارد شده معتبر نیست.", status=400):
    if not condition:
        raise Problem(message, status)


def allowed(condition):
    require(condition, "دسترسی به این بخش مجاز نیست.", 403)


def principal(request, lock=False):
    user = request.user
    if not user.is_authenticated or not user.is_active:
        return "guest", None
    if (
        user.is_staff
        and user.is_superuser
        and not Artist.objects.filter(user=user).exists()
    ):
        return "admin", None
    profiles = Artist.objects.select_for_update() if lock else Artist.objects
    artist = profiles.defer("avatar").filter(user=user, user__is_active=True).first()
    if (
        artist
        and not user.is_staff
        and not user.is_superuser
        and request.session.get("artist_v") == artist.version
    ):
        return "artist", artist
    return "guest", None


def normalize(email):
    email = email.strip().lower()
    require(
        len(email) <= 254 and "." in email.partition("@")[2],
        "نشانی ایمیل معتبر وارد کنید.",
    )
    validate_email(email)
    return email


def digest(namespace, value):
    return salted_hmac("noora." + namespace, value, algorithm="sha256").hexdigest()


def challenge_key(email, artist):
    scope = f"change:{artist.pk}:{artist.version}" if artist else "login"
    return digest(scope, email)


def permit(key, now, limit, cooldown=0):
    window, _ = SendWindow.objects.select_for_update().get_or_create(
        key=key, defaults={"start": now}
    )
    if window.start <= now - timedelta(hours=1):
        window.start, window.count = now, 0
    if window.count >= limit or (
        window.last and window.last > now - timedelta(seconds=cooldown)
    ):
        return False
    window.count += 1
    window.last = now
    window.save()
    return True


@sensitive_variables()
@transaction.atomic
def issue(email, ip, artist=None):
    if settings.EMAIL_BACKEND == "django.core.mail.backends.dummy.EmailBackend":
        return None
    now = timezone.now()
    SendWindow.objects.filter(start__lt=now - timedelta(days=1)).delete()
    Challenge.objects.filter(expires__lt=now - timedelta(hours=1)).delete()
    if not permit(digest("ip", ip), now, settings.OTP_HOURLY_IP) or not permit(
        digest("email", email), now, settings.OTP_HOURLY_EMAIL, 60
    ):
        return False
    key = challenge_key(email, artist)
    code = f"{secrets.randbelow(1000000):06d}"
    Challenge.objects.update_or_create(
        key=key,
        defaults={
            "proof": digest(key, code),
            "expires": now + timedelta(minutes=3),
            "attempts": 0,
        },
    )
    purpose = "تغییر ایمیل" if artist else "ورود"
    # Same response and delivery regardless of whether an account exists.
    try:
        sent = send_mail(
            "نورا • " + purpose,
            f"کد {purpose} نورا {code}\nاعتبار سه دقیقه. کد را به کسی ندهید.",
            None,
            [email],
        )
    except (OSError, ValueError):
        sent = 0
    if not sent:
        Challenge.objects.filter(key=key).delete()
        return None
    return True


@sensitive_variables()
@transaction.atomic
def verify(request, email, code, artist=None):
    key = challenge_key(email, artist)
    row = Challenge.objects.select_for_update().filter(key=key).first()
    if not row or row.expires <= timezone.now() or row.attempts >= 5:
        return False
    if not constant_time_compare(row.proof, digest(key, str(code))):
        row.attempts += 1
        row.save(update_fields=["attempts"])
        return False
    row.delete()
    other = Artist.objects.select_for_update().filter(email=email).first()
    if artist:
        if other:
            return False
        artist = Artist.objects.select_for_update().get(pk=artist.pk)
        if request.session.get("artist_v") != artist.version:
            return False
        Challenge.objects.filter(
            key__in=[challenge_key(e, None) for e in (artist.email, email)]
        ).delete()
        artist.email = email
        artist.version += 1
        artist.save(update_fields=["email", "version"])
        request.session.cycle_key()
    else:
        artist = other
        if not artist:
            user = get_user_model().objects.create_user(
                username="artist-" + uuid4().hex
            )
            artist = Artist.objects.create(email=email, user=user)
        user = artist.user
        if not user.is_active or user.is_staff or user.is_superuser:
            return False
        login(request, user, backend="django.contrib.auth.backends.ModelBackend")
        request.session.set_expiry(12 * 3600)
    request.session["artist_v"] = artist.version
    return True


def auth_action(request, action, data):
    role, artist = principal(request)
    if action in ("logout", "logout-all"):
        if action == "logout-all":
            allowed(artist)
            from django.db.models import F

            Artist.objects.filter(pk=artist.pk).update(version=F("version") + 1)
        logout(request)
        return
    allowed(role == ("artist" if data.get("change") is True else "guest"))
    email = normalize(data["email"])
    if action == "issue":
        from config.admin_security import client_ip

        # Don't share one OTP budget between all visitors behind the Render proxy.
        address = client_ip(request) or request.META.get("REMOTE_ADDR", "")
        sent = issue(email, address, artist)
        require(
            sent is not None,
            "ارسال ایمیل در حال حاضر ممکن نیست. لطفاً بعداً دوباره تلاش کنید.",
            503,
        )
        require(
            sent,
            "برای ارسال دوباره یک دقیقه صبر کنید. تعداد درخواست‌ها در ساعت محدود است.",
            429,
        )
    else:
        require(
            verify(request, email, data["code"], artist),
            "کد معتبر نیست یا زمان آن تمام شده است.",
        )
