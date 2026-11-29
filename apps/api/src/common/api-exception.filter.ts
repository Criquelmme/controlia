import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';

type FastifyReplyLike = {
  status: (code: number) => { send: (body: unknown) => void };
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const reply = host.switchToHttp().getResponse<FastifyReplyLike>();
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse();
      const message =
        typeof response === 'string'
          ? response
          : (response as { message?: string | string[] }).message;
      reply.status(status).send({
        error: Array.isArray(message) ? message.join(', ') : message ?? exception.message,
      });
      return;
    }

    console.error('Unhandled API error', exception);
    reply.status(HttpStatus.INTERNAL_SERVER_ERROR).send({
      error: 'No pudimos completar la operación. Intenta nuevamente.',
    });
  }
}
