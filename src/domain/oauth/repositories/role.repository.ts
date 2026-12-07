export interface RoleRepository {
  findNamesByUserAndClient(userId: number, clientId: string): Promise<string[]>;
}
