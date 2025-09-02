export default class ApplicationEnv {
  public static readonly PostgreUrl = String(process.env.POSTGRES_URL);

  public static readonly AppEnv = String(process.env.APP_ENV);
}
