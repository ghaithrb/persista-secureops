import {
  CollectionResponse,
  ErrorResponse,
  ListResponse,
  MessageResponse,
  SuccessResponse,
} from '../models/api-response.model';

export function dataView<T>(data: T): SuccessResponse<T> {
  return { status: 'success', data };
}

export function dataMessageView<T>(data: T, message: string) {
  return { status: 'success' as const, message, data };
}

export function collectionView<T>(data: T[]): CollectionResponse<T> {
  return { status: 'success', count: data.length, data };
}

export function listView<T>(data: T[]): ListResponse<T> {
  return { status: 'success', data };
}

export function messageView(message: string): MessageResponse {
  return { status: 'success', message };
}

export function probeStatusView<T>(serviceId: number, data: T) {
  return { service_id: serviceId, data };
}

export function probeHistoryView<T>(serviceId: number, results: T[]) {
  return { service_id: serviceId, results };
}

export function healthView(healthy: boolean, timestamp = new Date().toISOString()) {
  return {
    status: healthy ? 'healthy' : 'unhealthy',
    database: healthy ? 'connected' : 'disconnected',
    timestamp,
  };
}

export function errorView(
  message: string | object,
  path: string,
  timestamp = new Date().toISOString(),
): ErrorResponse {
  return { status: 'error', message, path, timestamp };
}
