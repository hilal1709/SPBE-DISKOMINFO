/**
 * Login wajib di production apa pun nilai AUTH_REQUIRED (env yang hilang tidak boleh membuka CMS).
 * Mode demo tanpa akun hanya untuk pengembangan tanpa database.
 */
export const authRequired = process.env.NODE_ENV === "production" || !!process.env.DATABASE_URL || process.env.AUTH_REQUIRED === "true";
