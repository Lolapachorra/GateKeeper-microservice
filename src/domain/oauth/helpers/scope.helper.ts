export class ScopeHelper {
  static readonly parseScope = (scope: string | undefined | null): string[] => {
    if (!scope) return [];
    return [...new Set(scope.split(' ').filter(Boolean))];
  };

  static readonly formatScope = (scope: string[]): string => scope.join(' ');
}
