const mongoose = require('mongoose');

// Custom error class for application-specific errors
class AppError extends Error {
  constructor(message, statusCode, code = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

// Handle Mongoose validation errors
const handleValidationError = (err) => {
  const errors = Object.values(err.errors).map(error => {
    if (error.kind === 'required') {
      return `${error.path} is required`;
    }
    if (error.kind === 'minlength') {
      return `${error.path} must be at least ${error.properties.minlength} characters long`;
    }
    if (error.kind === 'maxlength') {
      return `${error.path} cannot exceed ${error.properties.maxlength} characters`;
    }
    if (error.kind === 'min') {
      return `${error.path} must be at least ${error.properties.min}`;
    }
    if (error.kind === 'max') {
      return `${error.path} cannot exceed ${error.properties.max}`;
    }
    if (error.kind === 'enum') {
      return `${error.path} must be one of: ${error.properties.enumValues.join(', ')}`;
    }
    return error.message;
  });

  return new AppError(errors.join(', '), 400, 'VALIDATION_ERROR');
};

// Handle Mongoose cast errors (invalid ObjectId, etc.)
const handleCastError = (err) => {
  let message = 'Invalid data format';
  
  if (err.path === '_id') {
    message = 'Invalid ID format';
  } else if (err.kind === 'ObjectId') {
    message = `Invalid ${err.path} format`;
  } else if (err.kind === 'Number') {
    message = `${err.path} must be a valid number`;
  } else if (err.kind === 'Date') {
    message = `${err.path} must be a valid date`;
  }

  return new AppError(message, 400, 'INVALID_FORMAT');
};

// Handle Mongoose duplicate key errors
const handleDuplicateKeyError = (err) => {
  let message = 'Duplicate value detected';
  let code = 'DUPLICATE_ERROR';

  // Extract field name from error
  const field = Object.keys(err.keyValue)[0];
  const value = err.keyValue[field];

  if (field === 'email') {
    message = `Email ${value} is already registered`;
    code = 'EMAIL_EXISTS';
  } else if (field === 'name') {
    message = `Name ${value} already exists`;
    code = 'NAME_EXISTS';
  } else if (err.keyPattern && err.keyPattern.hotelId && err.keyPattern.roomNumber) {
    message = `Room number ${err.keyValue.roomNumber} already exists in this hotel`;
    code = 'ROOM_EXISTS';
  } else {
    message = `${field} ${value} already exists`;
  }

  return new AppError(message, 400, code);
};

// Handle JWT errors
const handleJWTError = () => {
  return new AppError('Invalid token. Please log in again', 401, 'INVALID_TOKEN');
};

const handleJWTExpiredError = () => {
  return new AppError('Your token has expired. Please log in again', 401, 'TOKEN_EXPIRED');
};

// Handle MongoDB connection errors
const handleMongoError = (err) => {
  if (err.code === 'ECONNREFUSED') {
    return new AppError('Database connection failed', 500, 'DB_CONNECTION_ERROR');
  }
  if (err.code === 'ETIMEDOUT') {
    return new AppError('Database operation timed out', 500, 'DB_TIMEOUT');
  }
  return new AppError('Database error occurred', 500, 'DB_ERROR');
};

// Send error response in development
const sendErrorDev = (err, res) => {
  res.status(err.statusCode).json({
    success: false,
    error: {
      message: err.message,
      code: err.code || 'UNKNOWN_ERROR',
      stack: err.stack,
      details: err
    },
    timestamp: new Date().toISOString()
  });
};

// Send error response in production
const sendErrorProd = (err, res) => {
  // Operational, trusted error: send message to client
  if (err.isOperational) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        message: err.message,
        code: err.code || 'UNKNOWN_ERROR'
      },
      timestamp: new Date().toISOString()
    });
  } else {
    // Programming or other unknown error: don't leak error details
    console.error('ERROR 💥', err);
    
    res.status(500).json({
      success: false,
      error: {
        message: 'Something went wrong!',
        code: 'INTERNAL_ERROR'
      },
      timestamp: new Date().toISOString()
    });
  }
};

// Log errors for monitoring and debugging
const logError = (err, req) => {
  const errorLog = {
    timestamp: new Date().toISOString(),
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    error: {
      name: err.name,
      message: err.message,
      code: err.code,
      statusCode: err.statusCode,
      stack: err.stack
    }
  };

  // In production, you might want to send this to a logging service
  console.error('Error Log:', JSON.stringify(errorLog, null, 2));
};

// Main error handling middleware
const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  // Log error for debugging
  logError(err, req);

  // Handle specific error types
  if (err.name === 'ValidationError') {
    error = handleValidationError(err);
  } else if (err.name === 'CastError') {
    error = handleCastError(err);
  } else if (err.code === 11000) {
    error = handleDuplicateKeyError(err);
  } else if (err.name === 'JsonWebTokenError') {
    error = handleJWTError();
  } else if (err.name === 'TokenExpiredError') {
    error = handleJWTExpiredError();
  } else if (err.name === 'MongoError' || err.name === 'MongooseError') {
    error = handleMongoError(err);
  } else if (!err.statusCode) {
    // If no status code is set, it's likely an unhandled error
    error = new AppError(err.message || 'Internal server error', 500, 'INTERNAL_ERROR');
  }

  // Set default status code if not set
  error.statusCode = error.statusCode || 500;

  // Send appropriate error response based on environment
  if (process.env.NODE_ENV === 'development') {
    sendErrorDev(error, res);
  } else {
    sendErrorProd(error, res);
  }
};

// Async error wrapper to catch async errors
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Handle unhandled promise rejections
process.on('unhandledRejection', (err, promise) => {
  console.log('Unhandled Promise Rejection:', err.message);
  console.log('Shutting down the server due to unhandled promise rejection');
  
  // Close server & exit process
  process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.log('Uncaught Exception:', err.message);
  console.log('Shutting down the server due to uncaught exception');
  
  process.exit(1);
});

module.exports = {
  errorHandler,
  AppError,
  asyncHandler
};