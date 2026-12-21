/* خطأ متحكم فيه: بيرجع للعميل برسالة عربية واضحة + كود HTTP مناسب */

class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'AppError';
    this.status = status;
  }
}

const badRequest = (message) => new AppError(message, 400);
const unauthorized = (message = 'لازم تسجل الدخول الأول.') => new AppError(message, 401);
const forbidden = (message = 'مالكش صلاحية للعملية دي.') => new AppError(message, 403);
const notFound = (message = 'العنصر المطلوب مش موجود.') => new AppError(message, 404);

module.exports = { AppError, badRequest, unauthorized, forbidden, notFound };
