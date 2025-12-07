import { SetMetadata } from '@nestjs/common';

export const OPTIONAL_TENANT_CHECK_KEY = 'optionalTenantCheck';
export const OptionalTenantCheck = () => SetMetadata(OPTIONAL_TENANT_CHECK_KEY, true);
