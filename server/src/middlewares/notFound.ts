import { Request, Response, NextFunction } from 'express';
import { StatusCodes } from 'http-status-codes';
import AppError from '../utils/appError';

// Pass a 404 AppError: the error handler takes the status from the error itself,
// so setting res.status here alone would be overwritten with a 500.
const notFoundMiddleware = (req: Request, res: Response, next: NextFunction) => {
  next(new AppError(`Not Found - ${req.originalUrl}`, StatusCodes.NOT_FOUND));
};

export default notFoundMiddleware;
