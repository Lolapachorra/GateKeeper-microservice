import { type EntityManager, ILike } from 'typeorm';
import { Email } from '../../../../../domain/user/value-objects/email.vo.js';
import { TransactionContext } from '../transaction-context.js';
import { TypeormUserRepository } from './typeorm-user.repository.js';

describe('TypeormUserRepository.findByEmail', () => {
  const searchedPattern = async (email: string) => {
    const findOneBy = vi.fn().mockResolvedValue(null);
    const manager = { getRepository: () => ({ findOneBy }) } as unknown as EntityManager;
    await TransactionContext.run(manager, () => new TypeormUserRepository().findByEmail(Email.restore(email)));
    return findOneBy.mock.calls[0]?.[0];
  };

  it('escapes the (I)LIKE wildcards and the escape character', async () => {
    expect(await searchedPattern('a_b%c\\d@x.com')).toEqual({ email: ILike('a\\_b\\%c\\\\d@x.com') });
  });

  it('leaves ordinary e-mails untouched', async () => {
    expect(await searchedPattern('ada@example.com')).toEqual({ email: ILike('ada@example.com') });
  });
});
