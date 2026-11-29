export interface SuccessResponse<T> {
  status: 'success';
  data: T;
}

export interface CollectionResponse<T> {
  status: 'success';
  count: number;
  data: T[];
}

export interface ListResponse<T> {
  status: 'success';
  data: T[];
}

export interface MessageResponse {
  status: 'success';
  message: string;
}

export interface ErrorResponse {
  status: 'error';
  message: string | object;
  path: string;
  timestamp: string;
}
