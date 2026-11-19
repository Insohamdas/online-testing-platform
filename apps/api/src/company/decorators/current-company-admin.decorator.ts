import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface CompanyAdmin {
  id: string;
  email: string;
  name: string;
}

export const CurrentCompanyAdmin = createParamDecorator(
  (data: keyof CompanyAdmin | undefined, ctx: ExecutionContext): CompanyAdmin | string => {
    const request = ctx.switchToHttp().getRequest();
    const admin = request.user as CompanyAdmin;
    return data ? admin?.[data] : admin;
  },
);
