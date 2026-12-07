/* إعدادات الموقع العامة (لا أسرار هنا).
   MS_CLIENT_ID: ضع هنا «Application (client) ID» لتطبيق Azure بعد تسجيله (SPA).
   مثال: "11111111-2222-3333-4444-555555555555". إذا بقي فارغاً يظهر في «الستوك» أن ربط مايكروسوفت غير مُعدّ. */
window.JT_CONFIG = {
  MS_CLIENT_ID: "",
  MS_AUTHORITY: "https://login.microsoftonline.com/organizations",
  MS_SCOPES: ["Files.Read.All", "Sites.Read.All"],
};
