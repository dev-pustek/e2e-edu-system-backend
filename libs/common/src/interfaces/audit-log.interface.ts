export interface AuditLogData {
  actor: string;
  action: string;
  entity: string;
  entityId: string;
  before?: any;
  after?: any;
  metadata?: Record<string, any>;
}
