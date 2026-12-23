import type { ApiError } from '@expim/contracts';
import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  ForbiddenException,
  HttpException,
  INestApplication,
  Logger,
  ParseIntPipe,
  ValidationPipe,
} from '@nestjs/common';
import type { ValidationError } from 'class-validator';

interface JsonResponse {
  status(code: number): { json(body: ApiError): void };
}

/** Приводит любую ошибку к форме ApiError с одной русской строкой. */
@Catch()
class ApiErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('ApiError');

  catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<JsonResponse>();
    let statusCode = 500;
    if (error instanceof HttpException) statusCode = error.getStatus();
    else if (isClientError(error)) statusCode = error.status;
    else this.logger.error(error instanceof Error ? error.stack : error);

    let message = 'Внутренняя ошибка сервера';
    if (error instanceof HttpException && /[а-яё]/i.test(error.message)) message = error.message;
    else if (statusCode === 404) message = 'Адрес не найден';
    else if (statusCode < 500) message = 'Некорректный запрос';

    response.status(statusCode).json({ statusCode, message });
  }
}

/** Ошибки разбора тела запроса приходят от express, а не от Nest. */
function isClientError(error: unknown): error is { status: number } {
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500;
}

const firstMessage = (errors: ValidationError[]): string =>
  Object.values(errors[0]?.constraints ?? {})[0] ?? 'Некорректные данные запроса';

export const parseId = new ParseIntPipe({
  exceptionFactory: () => new BadRequestException('Некорректный идентификатор записи'),
});

/** Имена, по которым можно обращаться к API. Дополнительные: ALLOWED_HOSTS=host1,host2 */
const allowedHosts = new Set([
  'localhost',
  '127.0.0.1',
  '[::1]',
  ...(process.env.ALLOWED_HOSTS ?? '').split(',').map((host) => host.trim().toLowerCase()).filter(Boolean),
]);

function isAllowedUrl(url: string): boolean {
  return URL.canParse(url) && allowedHosts.has(new URL(url).hostname);
}

/**
 * Авторизации в прототипе нет, поэтому API защищён от чужих сайтов:
 * - Host проверяется всегда: чужой домен может указывать на 127.0.0.1 (DNS rebinding);
 * - изменения принимаются только со своей страницы. Старые браузеры не шлют Sec-Fetch-Site,
 *   для них проверяется Origin. У curl и серверных клиентов нет ни того, ни другого.
 */
function rejectForeignRequests(
  req: { method: string; headers: { host?: string; origin?: string; 'sec-fetch-site'?: string } },
  _res: unknown,
  next: (error?: unknown) => void,
): void {
  const { host, origin, 'sec-fetch-site': site } = req.headers;
  const isRead = req.method === 'GET' || req.method === 'HEAD';
  const isOwnPage = site ? site === 'same-origin' || site === 'none' : origin === undefined || isAllowedUrl(origin);
  const isTrusted = isAllowedUrl(`http://${host}`) && (isRead || isOwnPage);
  next(isTrusted ? undefined : new ForbiddenException('Запрос с другого сайта отклонён'));
}

export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  app.use(rejectForeignRequests);
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      stopAtFirstError: true,
      exceptionFactory: (errors) => new BadRequestException(firstMessage(errors)),
    }),
  );
  app.useGlobalFilters(new ApiErrorFilter());
}
