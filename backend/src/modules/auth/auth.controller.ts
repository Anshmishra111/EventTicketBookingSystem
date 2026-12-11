import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import type { LoginInput, RegisterInput } from './auth.schema';

export class AuthController {
  constructor(private readonly service: AuthService) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.register(req.body as RegisterInput);
    res.status(201).json(result);
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.login(req.body as LoginInput);
    res.status(200).json(result);
  };

  me = (req: Request, res: Response): void => {
    res.status(200).json({ user: req.user });
  };
}
