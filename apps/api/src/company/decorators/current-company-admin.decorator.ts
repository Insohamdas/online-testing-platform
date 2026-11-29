import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

export interface CompanyAdmin {
  id: string;
  email: string;
  name: string;
}

export const CurrentCompanyAdmin = createParamDecorator(
  (data: keyof CompanyAdmin | undefined, ctx: ExecutionContext): CompanyAdmin | string => {
    const request = ctx.switchToHttp().getRequest<{ user: CompanyAdmin }>();
    const admin = request.user;
    return data ? admin?.[data] : admin;
  },
);
