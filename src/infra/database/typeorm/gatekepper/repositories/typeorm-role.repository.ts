import type { RoleRepository } from '../../../../../domain/oauth/repositories/role.repository.js';
import { RoleTypeormEntity } from '../entities/role-typeorm.entity.js';
import { UserRoleTypeormEntity } from '../entities/user-role-typeorm.entity.js';
import { TransactionContext } from '../transaction-context.js';

export class TypeormRoleRepository implements RoleRepository {
  private get repository() {
    return TransactionContext.getManager().getRepository(RoleTypeormEntity);
  }

  async findNamesByUserAndClient(userId: number, clientId: string): Promise<string[]> {
    const rows = await this.repository
      .createQueryBuilder('role')
      .innerJoin(UserRoleTypeormEntity, 'user_role', 'user_role.role_id = role.id')
      .where('user_role.user_id = :userId', { userId })
      .andWhere('role.client_id = :clientId', { clientId })
      .select('role.name', 'name')
      .orderBy('role.name')
      .getRawMany<{ name: string }>();

    return rows.map((row) => row.name);
  }
}
