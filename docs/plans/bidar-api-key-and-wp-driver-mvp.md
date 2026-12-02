# پلن اجرایی: کلید API کاربری و پلاگین وردپرس `bidar-connect` (MVP فاز ۱)

> وضعیت: پلن اجرایی، بدون پیاده‌سازی در این تسک.
> تاریخ بررسی کد: ۲۰۲۶-۱۱-۳۰.
> هدف: هر کاربر CRM بتواند از پنل برای خودش کلید API بسازد و یک سایت وردپرسی با همان کلید به CRM وصل شود.
> اصل: از مخازن دیدار فقط ایده گرفته می‌شود. هیچ کد، نام‌گذاری، متن رابط کاربری یا ساختاری کپی نمی‌شود.

---

## ۰. خلاصه تصمیم‌ها

| موضوع | تصمیم فاز ۱ | دلیل |
|---|---|---|
| سمت CRM | قابلیت کلید API از قبل وجود دارد. فاز ۱ فقط هاردنینگ امنیتی و اصلاح کوچک رابط پنل است. | زیرساخت `BidarUserApiKey`، احراز هویت و صفحه تنظیمات آماده است. |
| اندپوینت جدید CRM | ساخته نمی‌شود. | قرارداد همان REST بومی EspoCRM است. |
| پلاگین وردپرس | مستقل، حداقلی، بدون ووکامرس، بدون جدول اختصاصی، بدون کرون و بدون وب‌هوک. | دامنه MVP عمداً کوچک نگه داشته می‌شود. |
| قرارداد اتصال | قرارداد REST استاندارد `/api/v1`، کلید فقط در هدر `X-Api-Key`، HTTPS اجباری. | جلوگیری از لو رفتن کلید در URL، لاگ و Referer. |
| محل سورس پلاگین | `integrations/wordpress/bidar-connect/` | جدا از اکستنشن‌های Espo و اپ وب؛ قابل بسته‌بندی مستقل. |
| خروجی انتشار | `dist/bidar-connect-0.1.0.zip` | نصب مستقیم در وردپرس. |
| تکرارپذیری (Idempotency) | در فاز ۱ فقط سمت وردپرس: یک سرنخ آزمایشی و ذخیره شناسه آن. Idempotency سرور با `expoSyncId` در فاز ۲. | بدون اندپوینت جدید و بدون پیچیدگی اضافه. |
| مجوز پلاگین | `GPL-2.0-or-later` | سازگار با اکوسیستم وردپرس. |
| نسخه‌ها | پلاگین `0.1.0`، وردپرس `6.2+`، PHP `8.1+`. | حداقل نسخه‌های پشتیبانی‌شده. |
| نسخه اکستنشن CRM | فایل `manifest.json` فعلی `1.0.5` است و در این پلن تغییر نمی‌کند. | پلن قدیمی اشتباهاً `1.0.4` را ثابت کرده بود. |

---

## ۱. وضع موجود (بررسی‌شده)

### ۱.۱. سمت CRM

این بخش‌ها از قبل پیاده‌سازی شده‌اند:

- مسیر احراز هویت stateless با هدر `X-Api-Key`: فایل `extensions/bidar-sales/Authentication/BidarApiKeyLogin.php`، سازگاری با `ApiUser` بومی از طریق `UserFinder`، کلید شخصی کاربر با هش SHA-256 و `withBypassSecondStep()` برای درخواست‌های REST.
- سرویس مدیریت کلید: فایل `extensions/bidar-sales/Services/BidarApiKeyService.php`، تولید `bdr_` + ۴۸ کاراکتر hex، هش SHA-256، نمایش کلید خام فقط یک‌بار، چرخش، ابطال و فهرست.
- مسیرهای اختصاصی: `GET /BidarApiKey`، `POST /BidarApiKey`، `POST /BidarApiKey/:id/rotate` و `DELETE /BidarApiKey/:id`، ثبت‌شده در `extensions/bidar-sales/Resources/routes.json`.
- صفحه پنل: فایل `apps/web/src/pages/SettingsPage.tsx`، تب `api_keys` برای ساخت، نمایش یک‌باره، فهرست و ابطال کلید، همراه نمونه `curl` با هدر `X-Api-Key`.
- عبور هدر در Apache: فایل‌های `deploy/htaccess.template` و `deploy/public-htaccess.template` با قانون `E=HTTP_X_API_KEY:%{HTTP:X-Api-Key}`.
- مستندات: فایل `docs/API.md`، بخش‌های ۱.۱، ۱.۲ و ۳.۲.

### ۱.۲. شکاف‌های باقی‌مانده

| # | شکاف | محل | اثر | اقدام |
|---|---|---|---|---|
| ۱ | دسترسی CRUD جنریک `BidarUserApiKey` باز است. `acl:false` است و کنترلر خالی است. | `Resources/metadata/scopes/BidarUserApiKey.json` و `Controllers/BidarUserApiKey.php` | کاربر احرازشده می‌تواند رکورد کلید را مستقیم بخواند یا تغییر دهد، کلید باطل‌شده را فعال کند، `expiresAt` را عوض کند یا `allowedIpList` نامعتبر تزریق کند. | C1 |
| ۲ | فیلدهای حساس `readOnly` نیستند. | `Resources/metadata/entityDefs/BidarUserApiKey.json` | همان دور زدن سرویس از مسیر جنریک. | C1 |
| ۳ | پارس `expiresAt` با `strtotime` و timezone پیش‌فرض سرور انجام می‌شود و مقدار خراب fail-open است. | `Authentication/BidarApiKeyLogin.php` | کلید منقضی یا خراب ممکن است پذیرفته شود. | C2 |
| ۴ | ذخیره `lastUsedAt` با `date()` لوکال انجام می‌شود. | `Authentication/BidarApiKeyLogin.php` | اختلاف ساعت و داده ناسازگار با UTC. | C2 |
| ۵ | `KEY_PREFIX_LENGTH = 16` ولی `extractPrefix()` عدد `12` را هاردکد کرده است. | `Services/BidarApiKeyService.php` | ناهماهنگی قرارداد پیشوند. | C2 |
| ۶ | متد `listKeys()` بدون `limit` است. | `Services/BidarApiKeyService.php` | Query بدون سقف. | C2 |
| ۷ | متد `revokeKey()` روی کلید از قبل باطل، فیلدهای ابطال را بازنویسی می‌کند. | `Services/BidarApiKeyService.php` | داده حسابرسی خراب می‌شود. | C2 |
| ۸ | `expiresAt`، `createdAt`، `modifiedAt` و `revokedAt` با `date()` و `strtotime` لوکال مدیریت می‌شوند. | `Services/BidarApiKeyService.php` | ناسازگاری با UTC در Espo. | C2 |
| ۹ | وضعیت کلید در پنل همیشه «فعال» نمایش داده می‌شود و پیشوند دوبار «...» می‌گیرد. | `apps/web/src/pages/SettingsPage.tsx` | کلید باطل‌شده فعال دیده می‌شود و نمایش پیشوند نادرست است. | C4 |
| ۱۰ | ۵۸ تست هدفمند کلید API سبز هستند، اما `expiresAt` خراب، زمان UTC، محدودیت فهرست و ابطال تکراری را پوشش نمی‌دهند. | `extensions/bidar-sales/tests/Unit/` | رگرسیون امنیتی بدون تست. | C2 و C3 |

### ۱.۳. درس‌های `didar-api-doc` و `wp-didar`

این جدول فقط رفتار و ایده را خلاصه می‌کند. هیچ بخشی از کد، نام کلاس یا متن مرجع در پلاگین ما استفاده نمی‌شود.

| الگوی مرجع | مشکل | تصمیم ما |
|---|---|---|
| کلید در query string با `?apikey=` | لو رفتن در لاگ سرور، Referer و تاریخچه مرورگر | کلید فقط در هدر `X-Api-Key` |
| آدرس `https://app.didar.me/api/...` هاردکد شده | قفل شدن به یک سرویس و محیط | آدرس پایه قابل تنظیم و اعتبارسنجی‌شده |
| پاکت `{Response, Error}` با خطای HTTP 200 | تشخیص خطا برای کلاینت غیراستاندارد | کد وضعیت HTTP استاندارد و بدنه JSON |
| فایل `hooks.php` با بیش از ۳۶۰ خط | منطق درهم، تست‌ناپذیر و شکننده | کلاس‌های کوچک با مسئولیت واحد |
| کوئری خام روی `wc_orders` و `posts` | وابستگی به اسکیمای داخلی ووکامرس | فاز ۱ بدون ووکامرس؛ فاز ۲ با API رسمی ووکامرس |
| جدول اختصاصی `didar_error` با `dbDelta` و بدون `uninstall` | باقی‌ماندن داده و اسکیمای اضافه | بدون جدول؛ فقط option و transient؛ `uninstall.php` |
| نمایش کلید کامل در input متنی تنظیمات | لو رفتن کلید در HTML و اسکرین‌شات | فیلد password، نمایش فقط ۴ کاراکتر آخر، جریان «جایگزینی کلید» |
| بدون timeout و بدون بررسی کد وضعیت | هنگ کردن سایت و خطای مبهم | مهلت ۱۵ ثانیه، بررسی وضعیت، نگاشت خطا |
| ذخیره سفارش با `$_POST` بدون nonce | CSRF | `manage_options` + `check_admin_referer` |
| نمایش پیام خام سرور در متا یا UI | افشای اطلاعات و پیام غیرقابل فهم | پیام فارسی نگاشت‌شده؛ لاگ خام فقط در `WP_DEBUG` |
| مپینگ دسته سئو (Yoast/RankMath) در هسته | گسترش بی‌رویه دامنه | خارج از MVP |
| شناسه فیلد سفارشی هاردکد `Field_8783_13_33` | شکستن روی هر نصب دیگر | خارج از MVP |
| ساخت کرون و ارسال گروهی در activation | بار ناخواسته و رفتار غیرمنتظره | خارج از MVP |
| منوی سطح بالا با پنج زیرمنو | شلوغی پنل | یک صفحه زیر «تنظیمات» |
| نداشتن تست واقعی | رگرسیون خاموش | تست واحد CRM و چک‌لیست دستی پلاگین |

ایده‌های مثبتی که نگه می‌داریم، بدون کپی:

- یک کلید به‌ازای هر اتصال، با نام قابل فهم مثل «فروشگاه اصلی».
- کلاینت HTTP متمرکز و واحد.
- تبدیل ارقام فارسی و عربی به لاتین در شماره تلفن.
- تست اتصال قبل از استفاده.
- نگاشت خطا به پیام قابل فهم.
- سازگاری HPOS در فاز ۲، نه فاز ۱.
- ارسال گروهی و کرون در فاز ۲، نه فاز ۱.

### ۱.۴. قرارداد موجودیت `Lead` در CRM

این بخش برای جلوگیری از تکرار خطای پلن قبلی است.

| موضوع | مقدار درست | نکته |
|---|---|---|
| فیلدهای هویتی | `firstName`، `lastName` | فیلد `name` از نوع `personName` است و برای نوشتن نباید فرستاده شود. |
| تماس | `phoneNumber` | نوع `phone` با نوع پیش‌فرض `Mobile`. |
| ایمیل | `emailAddress` | اختیاری. |
| توضیح | `description` | متن آزاد، با سقف مشخص. |
| منبع | `source` | فقط مقادیر مجاز؛ مقدار درست برای وردپرس `Web Site` است. مقدار `wordpress-mvp` در پلن قبلی نامعتبر بود. |
| وضعیت | `status` | مقدار پیش‌فرض `New` است و همان را صریح می‌فرستیم. |
| شرکت | `accountName` | اختیاری. |
| مسئول رکورد | `assignedUserId` | از پاسخ `GET /App/user` گرفته می‌شود تا سرنخ برای صاحب کلید قابل مشاهده باشد. تخصیص به خود کاربر مجاز است. |
| شناسه یکتا | `expoSyncId` | فیلد سفارشی یکتا در `Lead` است. استفاده سرور-side آن به فاز ۲ موکول می‌شود. |

پیش‌نیاز مهم: کلید شخصی است، نه کلید کل workspace. کلید هویت صاحب خود را به ارث می‌برد. اگر نقش کاربر مجوز `Lead` create نداشته باشد، `Test Connection` موفق می‌شود اما ساخت سرنخ `403` برمی‌گرداند. این باید در پنل و مستندات توضیح داده شود.

---

## ۲. محدوده فاز ۱

### در محدوده

1. هاردنینگ CRM: C1، C2 و C3.
2. اصلاح کوچک پنل کلید API: C4.
3. پلاگین وردپرس `bidar-connect` با قابلیت‌های:
   - ذخیره `Base URL` و `API Key`.
   - تست اتصال با `GET /App/user`.
   - ارسال یک `Lead` آزمایشی با `POST /Lead`.
   - نمایش نتیجه، جلوگیری از ارسال تکراری آزمایشی و حذف کلید ذخیره‌شده در وردپرس.
   - `uninstall.php`.
4. مستند یک‌صفحه‌ای اتصال و نمونه `curl`.
5. اسکریپت بسته‌بندی و zip قابل نصب.

### خارج از محدوده (NON-GOAL)

- سینک سفارش ووکامرس به `Opportunity`.
- سازگاری HPOS.
- سینک محصول، تنوع، دسته‌بندی و مپینگ دسته سئو.
- تبدیل ارز `IRT`/`IRR`.
- کرون، ارسال گروهی و retry خودکار.
- جدول خطای اختصاصی.
- مپینگ فیلد سفارشی داینامیک.
- ستون وضعیت در لیست سفارشات.
- متاباکس «ارسال به بیدار» روی نوشته‌ها یا سفارش‌ها.
- پاپ‌آپ VoIP، وب‌هوک ورودی و Gravity Forms.
- ورود OAuth، چند سایت و شبکه وردپرس.
- صفحه چرخش کلید در پنل. اندپوینت چرخش می‌ماند، اما UI آن به فاز ۲ می‌رود.
- ارسال به WP.org و ترجمه‌های بیشتر از فارسی و انگلیسی.
- هر اندپوینت جدید CRM.

---

## ۳. گام‌های CRM

### گام C0: تأیید جریان پنل (بدون کد، مگر شکاف واقعی)

هدف: مطمئن شویم کاربر غیرادمین می‌تواند از `/settings#tab=api_keys` کلید بسازد.

- بررسی دسترسی مسیر `/settings` برای نقش غیرادمین.
- بررسی اینکه `GET /BidarApiKey` فقط کلیدهای خود کاربر را برمی‌گرداند.
- بررسی اینکه `plainKey` فقط در پاسخ `POST` برمی‌گردد و در `GET` وجود ندارد.
- اگر تب `api_keys` برای نقش‌های عادی مخفی است، فقط همان گارد را اصلاح می‌کنیم؛ طراحی جدید اضافه نمی‌شود.

اثبات: چک‌لیست دستی با یک کاربر غیرادمین که مجوز `Lead` create دارد.

### گام C1: بستن CRUD جنریک و `readOnly` کردن فیلدهای حساس

فایل‌های هدف: `extensions/bidar-sales/Resources/metadata/scopes/BidarUserApiKey.json`، `extensions/bidar-sales/Resources/metadata/entityDefs/BidarUserApiKey.json`، `extensions/bidar-sales/Controllers/BidarUserApiKey.php`، `extensions/bidar-sales/tests/Unit/BidarUserApiKeyMetadataTest.php` و تست جدید `extensions/bidar-sales/tests/Unit/BidarUserApiKeyControllerTest.php`.

تغییرها:

1. در scope، `disabled: true` اضافه شود:

```json
{
  "entity": true,
  "object": false,
  "acl": false,
  "tab": false,
  "disabled": true
}
```

2. در entityDefs، سه فیلد `isActive`، `expiresAt` و `allowedIpList` باید `readOnly: true` شوند. فیلدهای `keyHash`، `userId`، `keyPrefix`، `lastUsedAt`، `revokedAt` و `revokedByUserId` از قبل `readOnly` یا `internal` هستند و حفظ می‌شوند.

3. کنترلر موجود `Controllers/BidarUserApiKey.php` از حالت خالی خارج شود و اکشن‌های جنریک را ببندد.

نکته مهم: امضای متدهای والد در EspoCRM 10.1.4 شامل `Response` است. امضای پلن قبلی که فقط `Request` داشت، باعث Fatal Error می‌شد. امضای درست:

```php
<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Controllers;

use Espo\Core\Api\Request;
use Espo\Core\Api\Response;
use Espo\Core\Controllers\Record;
use Espo\Core\Exceptions\Forbidden;

class BidarUserApiKey extends Record
{
    public function getActionList(Request $request, Response $response): never
    {
        throw new Forbidden('Use GET /BidarApiKey.');
    }

    public function getActionRead(Request $request, Response $response): never
    {
        throw new Forbidden('Use GET /BidarApiKey.');
    }

    public function postActionCreate(Request $request, Response $response): never
    {
        throw new Forbidden('Use POST /BidarApiKey.');
    }

    public function putActionUpdate(Request $request, Response $response): never
    {
        throw new Forbidden('Direct modification is forbidden.');
    }

    public function patchActionUpdate(Request $request, Response $response): never
    {
        throw new Forbidden('Direct modification is forbidden.');
    }

    public function deleteActionDelete(Request $request, Response $response): never
    {
        throw new Forbidden('Use DELETE /BidarApiKey/:id.');
    }

    public function postActionGetDuplicateAttributes(Request $request): never
    {
        throw new Forbidden('Direct access is forbidden.');
    }

    public function postActionRestoreDeleted(Request $request): never
    {
        throw new Forbidden('Direct access is forbidden.');
    }
}
```

برای پوشش کامل، اکشن‌های `getActionListLinked`، `postActionCreateLink`، `deleteActionRemoveLink`، `putActionFollow` و `deleteActionUnfollow` هم با همان الگو `Forbidden` می‌دهند. چون scope هم `disabled` شده، این کنترلر لایه دفاع دوم است.

4. سرویس `BidarApiKeyService` مستقیماً از `EntityManager` استفاده می‌کند و نباید از `readOnly` یا `disabled` آسیب ببیند. این باید با تست سرویس و یک تست دستی `POST /BidarApiKey` تأیید شود.

اثبات:

- تست متادیتا: `BidarUserApiKeyMetadataTest` بررسی کند مقدار `scope['disabled']` برابر `true` است و سه فیلد `isActive`، `expiresAt` و `allowedIpList` همگی `readOnly` هستند.
- تست کنترلر: با `newInstanceWithoutConstructor()` و mock کردن `Request` و `Response` بررسی شود هر اکشن `Forbidden` می‌دهد.
- دستور بررسی: `curl -X GET /api/v1/BidarUserApiKey` با کلید معتبر باید `403` بدهد.

### گام C2: UTC، fail-closed، ثابت‌ها، ابطال idempotent و سقف فهرست

فایل‌های هدف: `extensions/bidar-sales/Authentication/BidarApiKeyLogin.php`، `extensions/bidar-sales/Services/BidarApiKeyService.php`، `extensions/bidar-sales/tests/Unit/BidarApiKeyLoginTest.php` و `extensions/bidar-sales/tests/Unit/BidarApiKeyServiceTest.php`.

پیش از تغییر UTC، داده موجود باید بررسی شود. مقادیر قدیمی با timezone پیش‌فرض PHP در زمان نوشتن ذخیره شده‌اند. اگر آن timezone غیر UTC بوده، مقادیر `expiresAt`، `createdAt`، `modifiedAt`، `revokedAt` و `lastUsedAt` کلیدهای موجود با یک اسکریپت یک‌باره از همان timezone به UTC تبدیل می‌شوند. قبل از migration یک backup از جدول گرفته می‌شود. اگر تعداد کلیدها کم است و صحت زمان‌های قبلی قابل اعتماد نیست، گزینه ساده‌تر این است که همه کلیدهای قبلی باطل شوند و کاربران کلید جدید بسازند. این تصمیم باید در release note بیاید.

تغییرهای `BidarApiKeyLogin`:

1. پارس `expiresAt` با `DateTimeImmutable` و timezone مشخص UTC:

```php
$expiresAt = $keyRecord->get('expiresAt');

if ($expiresAt !== null && $expiresAt !== '') {
    if (is_numeric($expiresAt)) {
        $expireTimestamp = (int) $expiresAt;
    } else {
        try {
            $expireTimestamp = (new DateTimeImmutable(
                (string) $expiresAt,
                new DateTimeZone('UTC')
            ))->getTimestamp();
        } catch (Throwable) {
            return Result::fail(FailReason::DENIED);
        }
    }

    if ($expireTimestamp <= time()) {
        return Result::fail(FailReason::DENIED);
    }
}
```

2. ذخیره `lastUsedAt` با `gmdate('Y-m-d H:i:s')`.
3. حذف import بلااستفاده و اضافه کردن importهای `DateTimeImmutable`، `DateTimeZone` و `Throwable` در سرویس و کلاس ورود.

تغییرهای `BidarApiKeyService`:

1. ثابت پیشوند: مقدار `KEY_PREFIX_LENGTH` را به `12` تغییر بده و همان ثابت را در `extractPrefix()` استفاده کن:

```php
public const KEY_PREFIX_LENGTH = 12;

public function extractPrefix(string $plainKey): string
{
    return substr($plainKey, 0, self::KEY_PREFIX_LENGTH) . '...';
}
```

2. سقف فهرست:

```php
$collection = $this->entityManager
    ->getRDBRepository('BidarUserApiKey')
    ->where(['userId' => $userId])
    ->order('createdAt', 'desc')
    ->limit(0, 200)
    ->find();
```

تست موجود `testListKeysHidesKeyHash` باید انتظار `limit(0, 200)` را هم به mock اضافه کند، وگرنه زنجیره mock می‌شکند.

3. ابطال idempotent: پس از `assertOwnership`، اگر کلید از قبل `isActive === false` است، بدون تغییر `revokedAt` و `revokedByUserId` مقدار `true` برگردد.

4. پارس و ذخیره UTC برای `expiresAt`. گارد فعلی `is_string` حفظ می‌شود:

```php
if (!empty($data['expiresAt']) && is_string($data['expiresAt'])) {
    try {
        $expiresAtDate = new DateTimeImmutable($data['expiresAt'], new DateTimeZone('UTC'));
    } catch (Throwable) {
        throw new BadRequest('Invalid expiresAt format.');
    }

    if ($expiresAtDate->getTimestamp() <= time()) {
        throw new BadRequest('Expiration date must be in the future.');
    }

    $expiresAt = $expiresAtDate
        ->setTimezone(new DateTimeZone('UTC'))
        ->format('Y-m-d H:i:s');
}
```

5. جایگزینی `date('Y-m-d H:i:s')` با `gmdate('Y-m-d H:i:s')` در `createdAt`، `modifiedAt` و `revokedAt`.

6. گارد فعلی کاربران `system`، `portal` و `api` حفظ می‌شود. این گارد در کد فعلی وجود دارد و پلن قبلی اشتباهاً آن را «فقط برای کاربر دیگر» توصیف کرده بود.

اثبات:

- تست `expiresAt = 'not-a-valid-date'` باید `DENIED` بدهد.
- تست `lastUsedAt` با timezone تست `Asia/Tehran` باید مقدار UTC را ذخیره کند.
- تست `KEY_PREFIX_LENGTH` و `extractPrefix` هماهنگ باشند.
- تست `listKeys` بررسی کند `limit(0, 200)` صدا زده می‌شود.
- تست ابطال دوباره بررسی کند `revokedAt` و `revokedByUserId` اولیه حفظ می‌شوند.

### گام C3: رگرسیون کامل CRM

```bash
vendor/bin/phpunit -c extensions/phpunit.xml \
  extensions/bidar-sales/tests/Unit/BidarUserApiKeyMetadataTest.php \
  extensions/bidar-sales/tests/Unit/BidarUserApiKeyControllerTest.php \
  extensions/bidar-sales/tests/Unit/BidarApiKeyLoginTest.php \
  extensions/bidar-sales/tests/Unit/BidarApiKeyServiceTest.php \
  extensions/bidar-sales/tests/Unit/BidarApiKeyActionsTest.php

vendor/bin/phpunit -c extensions/phpunit.xml extensions/bidar-sales/tests
```

وضعیت baseline در زمان نوشتن پلن: مجموعه کامل ۳۲۰ تست و ۳ failure از قبل در `PostImportTest` دارد. این failureها به کلید API مرتبط نیستند و در این پلن رفع نمی‌شوند. معیار C3 این است که تست‌های هدفمند کامل سبز شوند و مجموعه کامل هیچ failure جدیدی نسبت به baseline نگیرد. اگر تیم می‌خواهد مجموعه کامل کاملاً سبز شود، آن سه مورد باید در تسک جداگانه بررسی شوند.

نسخه `manifest.json` در این پلن تغییر نمی‌کند. مقدار فعلی `1.0.5` است. اگر فرایند انتشار نسخه را عوض کرد، همان‌جا تصمیم گرفته می‌شود.

### گام C4: اصلاح کوچک پنل کلید API

فایل‌های هدف: `apps/web/src/pages/SettingsPage.tsx` و `apps/web/src/test/SettingsPage.test.tsx`.

تغییرها:

1. وضعیت کلید از `key.isActive` خوانده شود، نه مقدار ثابت. برچسب‌ها:
   - فعال: سبز.
   - باطل: خاکستری یا قرمز.
2. پیشوند کلید فقط یک‌بار «...» نمایش داده شود. سرور از قبل `...` را برمی‌گرداند؛ UI دوباره اضافه نکند.
3. متن راهنمای بالای تب به پلاگین `bidar-connect` و هدر `X-Api-Key` اشاره کند.
4. اگر کلید باطل است، دکمه ابطال مخفی یا غیرفعال شود.

اثبات:

- تست Vitest بررسی کند کلید `isActive: false` با برچسب «باطل» رندر می‌شود.
- تست بررسی کند پیشوند `bdr_12345678...` به `bdr_12345678......` تبدیل نمی‌شود.
- اجرای دستور `npm --prefix apps/web run test:ci` و سبز شدن تست.

---

## ۴. پلاگین وردپرس `bidar-connect`

### ۴.۱. ساختار فایل‌ها

```text
integrations/wordpress/bidar-connect/
├── bidar-connect.php
├── includes/
│   ├── class-client.php
│   ├── class-settings.php
│   └── class-admin.php
├── languages/
│   ├── bidar-connect-fa_IR.po
│   └── bidar-connect-fa_IR.mo
├── LICENSE
├── readme.txt
└── uninstall.php
```

سورس در `integrations/wordpress/bidar-connect/` می‌ماند و خروجی قابل نصب در `dist/` ساخته می‌شود. `dist/` در `.gitignore` است و وارد مخزن نمی‌شود.

هدر اصلی پلاگین:

```php
/**
 * Plugin Name: Bidar Connect
 * Description: Connect a WordPress site to Bidar CRM with a personal API key.
 * Version: 0.1.0
 * Requires at least: 6.2
 * Requires PHP: 8.1
 * License: GPL-2.0-or-later
 * Text Domain: bidar-connect
 * Domain Path: /languages
 */
```

### ۴.۲. مسئولیت فایل‌ها

| فایل | مسئولیت | نباید داشته باشد |
|---|---|---|
| `bidar-connect.php` | هدر پلاگین، ثابت‌ها، `require`، هوک activation/deactivation، بارگذاری textdomain | منطق HTTP، HTML تنظیمات، کوئری |
| `includes/class-client.php` | `wp_remote_request`، هدر `X-Api-Key`، تست اتصال، ساخت Lead، نگاشت خطا به `WP_Error` | دسترسی به option، HTML، echo |
| `includes/class-settings.php` | ثبت option، sanitize، نرمال‌سازی Base URL، ماسک کلید، دسترسی به تنظیمات | درخواست شبکه، HTML کامل صفحه |
| `includes/class-admin.php` | منوی تنظیمات، رندر فرم، handlerهای `admin_post`، notice، اعتبارسنجی ورودی | منطق خام HTTP |
| `uninstall.php` | حذف option و transientها | حذف داده‌های دیگر یا جدول |
| `readme.txt` | توضیح نصب، استفاده، محدودیت‌ها و changelog | ادعای فیچرهای فاز ۲ |

### ۴.۳. قرارداد تنظیمات

نام option: `bidar_connect_settings` با `autoload = false`. صفحه تنظیمات در زمان رندر هیچ درخواست شبکه‌ای به CRM نمی‌زند؛ همه درخواست‌ها فقط با کلیک صریح کاربر اجرا می‌شوند.

| کلید | نوع | قاعده |
|---|---|---|
| `base_url` | string | اجباری، فقط `https`، بدون username/password، بدون query و fragment، بدون `/` انتهایی. نمونه: `https://crm.example.com/api/v1` |
| `api_key` | string | اجباری، بدون فاصله و خط جدید، فقط در زمان ذخیره از کاربر گرفته می‌شود، بعد از ذخیره هرگز کامل چاپ نمی‌شود. |
| `crm_user_id` | string | بعد از `Test Connection` موفق ذخیره می‌شود. |
| `crm_user_name` | string | برای نمایش «متصل به ...» ذخیره می‌شود. |
| `last_test_lead` | array | شامل `id` و `created_at` برای جلوگیری از ارسال تکراری آزمایشی. |

رفتار ذخیره:

- اگر چک‌باکس «جایگزینی کلید» تیک نخورده باشد، کلید قبلی حفظ می‌شود.
- اگر تیک خورده و فیلد خالی باشد، خطا نمایش داده می‌شود و تنظیمات قبلی حفظ می‌شوند.
- با تغییر `base_url` یا `api_key`، مقادیر `crm_user_id`، `crm_user_name` و `last_test_lead` پاک می‌شوند.
- کلید با `sanitize_text_field` پاک‌سازی می‌شود، اما در HTML دوباره چاپ نمی‌شود.
- نمایش کلید فقط به شکل `••••` + چهار کاراکتر آخر است.
- دکمه «حذف کلید» کلید و داده‌های اتصال را پاک می‌کند.

### ۴.۴. قرارداد HTTP

| موضوع | مقدار |
|---|---|
| تست اتصال | `GET {base_url}/App/user` |
| ساخت سرنخ | `POST {base_url}/Lead` |
| هدرها | `X-Api-Key`، `Accept: application/json`، `Content-Type: application/json`، `User-Agent: BidarConnect/0.1.0` |
| timeout | ۱۵ ثانیه |
| SSL | `sslverify => true` |
| redirect | مقدار `redirection => 0` تا هدر کلید به میزبان دیگر نرود |
| حجم پاسخ | حداکثر ۱ مگابایت |
| روش | `wp_remote_request` |
| تلاش دوباره خودکار | ندارد؛ برای `POST` هرگز retry خودکار انجام نمی‌شود |
| پارس پاسخ | پاسخ JSON با `json_decode` و بررسی خطا؛ پاسخ غیر JSON خطای قراردادی است |
| خطای شبکه | خطای `WP_Error` به پیام «ارتباط برقرار نشد» نگاشت می‌شود |

پاسخ `GET /App/user` شامل شیء `user` است. پلاگین از آن `user.id`، `user.name` و `user.userName` را استخراج می‌کند. اگر `user.id` موجود نباشد، پاسخ نامعتبر تلقی می‌شود.

کلید فقط در هدر ارسال می‌شود. هیچ `?apikey=`، هیچ `Authorization` و هیچ کلیدی در URL یا body قرار نمی‌گیرد.

### ۴.۵. بدنه ساخت `Lead`

```json
{
  "firstName": "سهراب",
  "lastName": "سپهری",
  "phoneNumber": "09121112233",
  "emailAddress": "user@example.com",
  "description": "پیام آزمایشی از وردپرس",
  "source": "Web Site",
  "status": "New",
  "assignedUserId": "USER_ID_FROM_APP_USER"
}
```

قواعد:

- نام: دو فیلد `firstName` و `lastName` اجباری هستند و حداکثر ۱۰۰ کاراکتر دارند.
- تلفن: فیلد `phoneNumber` اجباری است. ارقام فارسی و عربی به لاتین تبدیل می‌شوند، فاصله و خط تیره حذف می‌شود و پیشوندهای `+98`، `0098` و `98` به `0` تبدیل می‌شوند. اگر شماره ۱۰ رقم باشد و با `9` شروع شود، یک `0` به ابتدای آن اضافه می‌شود. شماره نهایی باید ۱۰ تا ۱۵ رقم باشد.
- ایمیل: فیلد `emailAddress` اختیاری است و با `sanitize_email` و `is_email` بررسی می‌شود.
- توضیح: فیلد `description` اختیاری است، با `sanitize_textarea_field` پاک می‌شود و حداکثر ۲۰۰۰ کاراکتر دارد.
- شرکت: فیلد `accountName` در فاز ۱ فرستاده نمی‌شود.
- منبع: فیلد `source` همیشه مقدار `Web Site` دارد.
- وضعیت: فیلد `status` همیشه مقدار `New` دارد.
- مسئول: فیلد `assignedUserId` از `crm_user_id` گرفته می‌شود. اگر موجود نباشد، قبل از ساخت سرنخ یک‌بار `GET /App/user` صدا زده می‌شود و مقدار ذخیره می‌شود.
- شناسه یکتا: فیلد `expoSyncId` در فاز ۱ فرستاده نمی‌شود. Idempotency سرور به فاز ۲ موکول می‌شود.

### ۴.۶. جریان کاربری

در فاز ۱ هیچ متاباکسی روی نوشته‌ها یا سفارش‌ها اضافه نمی‌شود. اثبات اتصال از همان صفحه تنظیمات و با فرم «سرنخ آزمایشی» انجام می‌شود تا پلاگین به ساختار محتوای سایت گره نخورد.

1. نصب و فعال‌سازی zip در وردپرس تمیز.
2. رفتن به «تنظیمات → Bidar Connect».
3. وارد کردن `Base URL` و `API Key` و ذخیره. دکمه‌های تست و ارسال همیشه از تنظیمات ذخیره‌شده استفاده می‌کنند، نه مقادیر ذخیره‌نشده فرم.
4. زدن «تست اتصال». در موفقیت، نام کاربر CRM نمایش داده می‌شود و `crm_user_id` ذخیره می‌شود.
5. پر کردن فرم «ارسال سرنخ آزمایشی» و ارسال.
6. نمایش شناسه سرنخ ساخته‌شده و ذخیره آن در `last_test_lead`.
7. دکمه ارسال آزمایشی تا پاک کردن نتیجه غیرفعال می‌ماند تا رکورد تکراری ساخته نشود.
8. دکمه «پاک کردن نتیجه آزمایش» اجازه یک آزمایش جدید می‌دهد.
9. دکمه «حذف کلید» اتصال را قطع می‌کند.
10. نتیجه هر اکشن در transient مخصوص همان کاربر ذخیره می‌شود، بعد از نمایش حذف می‌شود و هیچ پیام خامی از query string خوانده نمی‌شود.
11. حذف پلاگین با `uninstall.php` همه option و transientها را پاک می‌کند.

### ۴.۷. چک‌لیست امنیت وردپرس

- محافظت از دسترسی مستقیم: `defined('ABSPATH') || exit;` در همه فایل‌های PHP.
- مجوز: `current_user_can('manage_options')` برای تنظیمات و همه `admin_post`ها.
- محافظت CSRF: `check_admin_referer()` برای هر فرم و اکشن.
- اکشن‌های `admin_post_*` فقط برای کاربر واردشده هستند؛ هیچ `admin_post_nopriv_*` وجود ندارد.
- پس از هر `admin_post`، `wp_safe_redirect` به صفحه تنظیمات انجام می‌شود و سپس `exit`.
- ورودی‌ها: `wp_unslash` و سپس `sanitize_text_field`، `sanitize_email`، `sanitize_textarea_field`، `esc_url_raw` و `absint`.
- خروجی‌ها: `esc_html`، `esc_attr`، `esc_url` و `wp_kses_post`.
- کلید بعد از ذخیره در HTML چاپ نمی‌شود.
- کلید در URL، query string یا body نمی‌رود.
- آدرس پایه فقط `https` است. استثنای `http` فقط برای `localhost`، `127.0.0.1` و دامنه‌های `.test` وقتی `WP_DEBUG` روشن است.
- مقدار `redirection => 0` تنظیم می‌شود تا کلید به میزبان دیگر منتقل نشود.
- هیچ پیام خام سرور در UI چاپ نمی‌شود. لاگ خام فقط در `WP_DEBUG` و با حذف هدر کلید.
- هیچ جدول اختصاصی، `dbDelta`، `$wpdb` یا `eval` وجود ندارد.
- فایل `uninstall.php` با `defined('WP_UNINSTALL_PLUGIN') || exit;` محافظت می‌شود و فقط `delete_option` و `delete_transient` مربوط به پلاگین را انجام می‌دهد.
- رشته‌های منبع انگلیسی و ترجمه فارسی با text domain `bidar-connect`.
- فرم‌ها label دارند، پیام‌ها `role="status"` یا `role="alert"` دارند و فیلدهای URL و کلید `dir="ltr"` هستند.
- بدون CSS یا JavaScript سفارشی؛ فقط کلاس‌های استاندارد وردپرس استفاده می‌شوند.
- در حالت راست‌چین وردپرس، صفحه بدون اسکرول افقی و بدون بریدگی نمایش داده می‌شود.

### ۴.۸. نگاشت خطاها

| کد داخلی | پیام فارسی | زمان |
|---|---|---|
| `missing_config` | ابتدا آدرس CRM و کلید API را ذخیره کنید. | تنظیمات ناقص |
| `transport` | ارتباط با CRM برقرار نشد. آدرس، شبکه و گواهی SSL را بررسی کنید. | خطای شبکه یا SSL |
| `http_401` | کلید API نامعتبر، باطل یا منقضی است. | کلید اشتباه |
| `http_403` | کلید معتبر است اما اجازه لازم را ندارد. نقش کاربر و مجوز Lead را بررسی کنید. | ACL |
| `http_404` | مسیر API پیدا نشد. Base URL باید به `/api/v1` اشاره کند. | آدرس اشتباه |
| `http_429` | درخواست‌ها زیاد است. کمی بعد دوباره تلاش کنید. | محدودیت نرخ |
| `http_5xx` | خطای موقت در CRM رخ داد. لطفاً بعداً تلاش کنید. | خطای سرور |
| `invalid_response` | پاسخ CRM قابل خواندن نبود. | پاسخ JSON نامعتبر |
| `invalid_phone` | شماره تماس معتبر نیست. | اعتبارسنجی محلی |
| `duplicate_test` | یک سرنخ آزمایشی قبلاً ارسال شده است. برای آزمایش جدید، نتیجه قبلی را پاک کنید. | جلوگیری از تکرار |

### ۴.۹. بسته‌بندی و انتشار

- نسخه پلاگین: `0.1.0`.
- مقدار `Stable tag` در `readme.txt` برابر `0.1.0` است.
- اسکریپت `scripts/build-bidar-connect.sh` این مراحل را انجام می‌دهد:
  1. بررسی سینتکس همه فایل‌های PHP با `php -l`.
  2. بررسی نبود الگوهای ممنوع.
  3. کپی سورس به پوشه staging با نام `bidar-connect`.
  4. ساخت `dist/bidar-connect-0.1.0.zip`.
  5. بررسی سالم بودن zip با `unzip -t`.
- فایل zip فقط شامل خود پلاگین باشد؛ بدون `vendor`، `node_modules`، فایل تست و فایل‌های سیستمی.
- نصب روی وردپرس تمیز و بدون ووکامرس آزمایش می‌شود.

### ۴.۱۰. مستندات

فایل جدید `docs/connectors/wordpress.md` با این بخش‌ها:

- پیش‌نیازها: آدرس CRM، کلید API، مجوز `Lead` create.
- نصب zip و فعال‌سازی.
- تنظیم `Base URL` و `API Key`.
- تست اتصال.
- ارسال سرنخ آزمایشی.
- جدول خطاها.
- نکات امنیتی: HTTPS، هدر، ماسک کلید، IP whitelist و پروکسی.
- محدودیت‌های فاز ۱ و نقشه فاز ۲.
- نمونه `curl` برای `GET /App/user` و `POST /Lead`.

یک خط لینک به این مستند در `docs/API.md` اضافه می‌شود، بدون تغییر قرارداد API.

---

## ۵. معیار پذیرش

1. **پنل کلید API:**
   - کاربر غیرادمین با مجوز `Lead` create وارد `/settings#tab=api_keys` می‌شود.
   - کلید `bdr_...` می‌سازد و `plainKey` فقط یک‌بار نمایش داده می‌شود.
   - بعد از reload فقط پیشوند و ۴ کاراکتر آخر دیده می‌شود.
   - پاسخ `GET /BidarApiKey` هیچ‌وقت `keyHash` ندارد.
   - کلید باطل‌شده با برچسب «باطل» نمایش داده می‌شود.

2. **API CRM:**
   - دستور `curl -H "X-Api-Key: $KEY" "$BASE/App/user"` مقدار `200` و کاربر مالک را برمی‌گرداند.
   - کلید اشتباه، باطل یا منقضی مقدار `401` می‌دهد.
   - درخواست به `/api/v1/BidarUserApiKey` با متدهای GET/POST/PUT/PATCH/DELETE مقدار `403` می‌دهد.
   - کلید کاربر A به رکورد کاربر B در حد ACL دسترسی ندارد و `403` یا `404` می‌گیرد.

3. **اتصال وردپرس:**
   - در وردپرس تمیز ۶.۲+ و PHP 8.1+ بدون ووکامرس، zip نصب و فعال می‌شود.
   - آدرس پایه و کلید API ذخیره می‌شوند و کلید کامل در HTML دیده نمی‌شود.
   - «تست اتصال» نام کاربر CRM را نشان می‌دهد.
   - «ارسال سرنخ آزمایشی» یک رکورد `Lead` با منبع `Web Site`، وضعیت `New` و مسئول صاحب کلید می‌سازد.
   - ارسال دوم تا پاک کردن نتیجه آزمایش، رکورد تکراری نمی‌سازد.
   - با ابطال کلید در CRM، تست اتصال بعدی `401` و پیام فارسی درست نشان می‌دهد.
   - حذف پلاگین، option و transientها را پاک می‌کند و جدولی باقی نمی‌ماند.

4. **ضدالگوها:**
   - در سورس پلاگین هیچ رشته `didar.me`، `app.didar` یا `?apikey=` وجود ندارد.
   - هیچ کپی از `wp-didar` در مخزن نیست.
   - هیچ `dbDelta`، `$wpdb`، `eval` یا جدول اختصاصی وجود ندارد.
   - هیچ پیام خام سرور در UI چاپ نمی‌شود.

5. **کیفیت:**
   - تست‌های هدفمند CRM سبز هستند و مجموعه کامل failure جدیدی نسبت به baseline ندارد.
   - تست‌های Vitest مربوط به `SettingsPage` سبز هستند.
   - بررسی سینتکس با `php -l` روی همه فایل‌های پلاگین سبز است.
   - چک‌لیست دستی نصب، اتصال، ارسال، ابطال و حذف کامل است.

---

## ۶. تست‌ها و دستورات اثبات

### سمت CRM

```bash
vendor/bin/phpunit -c extensions/phpunit.xml \
  extensions/bidar-sales/tests/Unit/BidarUserApiKeyMetadataTest.php \
  extensions/bidar-sales/tests/Unit/BidarUserApiKeyControllerTest.php \
  extensions/bidar-sales/tests/Unit/BidarApiKeyLoginTest.php \
  extensions/bidar-sales/tests/Unit/BidarApiKeyServiceTest.php \
  extensions/bidar-sales/tests/Unit/BidarApiKeyActionsTest.php
```

```bash
vendor/bin/phpunit -c extensions/phpunit.xml extensions/bidar-sales/tests
```

انتظار: مجموعه هدفمند سبز؛ مجموعه کامل بدون failure جدید نسبت به ۳ failure شناخته‌شده `PostImportTest`.

### پنل وب

```bash
npm --prefix apps/web run test:ci
```

### پلاگین وردپرس

```bash
find integrations/wordpress/bidar-connect -name '*.php' -print0 | xargs -0 -n1 php -l
```

```bash
! grep -rInE 'apikey=|didar\.me|app\.didar' integrations/wordpress/bidar-connect
! grep -rInE 'dbDelta|\$wpdb|eval\(' integrations/wordpress/bidar-connect
grep -rIn 'X-Api-Key' integrations/wordpress/bidar-connect
```

```bash
bash scripts/build-bidar-connect.sh
unzip -t dist/bidar-connect-0.1.0.zip
```

### تست دستی E2E

1. یک CRM با HTTPS و حداقل یک کاربر غیرادمین دارای مجوز `Lead` create.
2. ساخت کلید در پنل و کپی آن.
3. نصب پلاگین در وردپرس تمیز.
4. ذخیره تنظیمات و تست اتصال.
5. ارسال سرنخ آزمایشی و بررسی رکورد در CRM.
6. تلاش برای ارسال دوباره و بررسی جلوگیری.
7. ابطال کلید و بررسی خطای `401`.
8. حذف پلاگین و بررسی پاک شدن option.

---

## ۷. ترتیب اجرا

1. **هاردنینگ C1 + C2 + C3:** هاردنینگ CRM با TDD. این کار اول انجام می‌شود چون پلاگین به آن وابسته است.
2. **پنل C4:** اصلاح کوچک پنل کلید API.
3. **اسکلت پلاگین:** فایل اصلی، `Settings`، `Client` و صفحه تنظیمات.
4. **اکشن‌ها:** تست اتصال، ارسال سرنخ آزمایشی، پاک کردن نتیجه و حذف کلید.
5. **بسته‌بندی و مستندات:** `readme.txt`، مستند یک‌صفحه‌ای، zip و تست نصب.
6. **تصمیم فاز ۲:** ووکامرس، HPOS، فرم‌سازها، کرون و idempotency سرور.

---

## ۸. ریسک‌ها و تصمیم‌های باقی‌مانده

| ریسک | اثر | کاهش یا تصمیم |
|---|---|---|
| ذخیره کلید به‌صورت plaintext در `wp_options` | دسترسی به دیتابیس یعنی دسترسی به کلید | پروتکل HTTPS، `autoload=false`، حداقل دسترسی دیتابیس، `uninstall`، عدم چاپ کلید. در فاز ۲ می‌توان رمزنگاری با کلیدهای وردپرس را بررسی کرد. |
| نداشتن مجوز `Lead` create برای صاحب کلید | تست اتصال سبز اما ارسال سرنخ `403` | پیام `http_403` و مستندسازی پیش‌نیاز نقش. |
| لیست IP و پروکسی/Cloudflare | سرور CRM آدرس واقعی سایت را نمی‌بیند و کلید را رد می‌کند | در MVP لیست IP خالی بماند یا IP خروجی سرور وردپرس وارد شود، نه IP بازدیدکننده. |
| از دست رفتن پاسخ پس از ساخت موفق سرنخ | ارسال دوباره و رکورد تکراری | در فاز ۱ دکمه ارسال آزمایشی قفل می‌شود. idempotency سرور با `expoSyncId` در فاز ۲. |
| redirect در Base URL | انتقال هدر کلید به میزبان دیگر | `redirection => 0` و الزام HTTPS. |
| اختلاف timezone سرور | داده زمانی ناسازگار | C2 با UTC. |
| نصب multisite | behavior متفاوت option و capability | خارج از فاز ۱. |
| مجوز پلاگین | انتشار عمومی | مجوز `GPL-2.0-or-later` انتخاب شده است. قبل از انتشار عمومی تأیید نهایی شود. |
| ارسال به WP.org | الزامات خواندنی و بررسی امنیتی | خارج از فاز ۱؛ `readme.txt` آماده می‌شود. |
| تغییر قرارداد Espo | شکستن پلاگین | تست قرارداد با `curl` و مستندسازی نسخه CRM. |
| حذف هدر توسط WAF یا پروکسی | `401` غیرمنتظره | تست اتصال و بررسی `X-Api-Key` در سرور. |
| `disabled: true` روی scope | احتمال اثر جانبی روی سرویس | با تست سرویس و `POST /BidarApiKey` تأیید می‌شود. در صورت شکست، فقط کنترلر مسدودکننده باقی می‌ماند. |

---

## ۹. فاز ۲ (خارج از این پلن)

- اتصال ووکامرس: سفارش به `Opportunity`، سازگاری HPOS، نگاشت وضعیت.
- فرم‌سازها: Contact Form 7 و Gravity Forms به `Lead`.
- سینک محصول، تنوع و دسته‌بندی.
- کرون و ارسال گروهی با قفل و backoff.
- تکرارپذیری سرور با `expoSyncId` و اندپوینت اختصاصی در صورت نیاز.
- صفحه چرخش کلید و تاریخ انقضا در پنل.
- کاهش نوشتن `lastUsedAt` با throttle، مثلاً حداکثر یک‌بار در دقیقه.
- سقف تعداد کلید فعال برای هر کاربر، مثلاً ۲۰ کلید.
- وب‌هوک ورودی و لاگ خطای ساخت‌یافته.
- ترجمه‌های بیشتر و انتشار در WP.org.

---

## ۱۰. تعریف انجام‌شدن (Definition of Done)

- [x] هاردنینگ C1: CRUD جنریک بسته و فیلدهای حساس `readOnly` شده‌اند.
- [x] هاردنینگ C2: UTC، fail-closed، ثابت پیشوند، سقف فهرست و ابطال idempotent پیاده شده‌اند.
- [x] رگرسیون C3: تست‌های هدفمند CRM سبز هستند و مجموعه کامل failure جدیدی ندارد.
- [x] پنل C4: وضعیت کلید و پیشوند در پنل درست نمایش داده می‌شوند.
- [x] پلاگین با ساختار مشخص و بدون وابستگی Composer ساخته شده است.
- [x] تست اتصال و ارسال سرنخ آزمایشی در وردپرس تمیز کار می‌کنند.
- [x] کلید در HTML، URL و لاگ ظاهر نمی‌شود.
- [x] فایل `uninstall.php` داده‌های پلاگین را پاک می‌کند.
- [x] مستند `docs/connectors/wordpress.md` نوشته شده است.
- [x] فایل zip در `dist/` ساخته و روی وردپرس تمیز نصب شده است.
- [x] چک‌لیست ضدالگوها و امنیت کامل است.
