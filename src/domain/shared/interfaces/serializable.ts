export interface Serializable {
  toJSON(): Record<string, unknown>;
}
