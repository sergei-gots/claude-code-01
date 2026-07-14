export class UpdateProfileCommand {
  constructor(
    public readonly userId: string,
    public readonly currentPassword: string,
    public readonly name?: string,
    public readonly email?: string,
  ) {}
}
