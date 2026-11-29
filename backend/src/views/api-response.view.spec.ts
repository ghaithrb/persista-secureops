import {
  collectionView,
  dataView,
  listView,
  messageView,
  probeHistoryView,
  probeStatusView,
} from './api-response.view';

describe('API response views', () => {
  it('creates a single-resource response', () => {
    expect(dataView({ id: 1 })).toEqual({ status: 'success', data: { id: 1 } });
  });

  it('creates collection responses with their item count', () => {
    expect(collectionView([{ id: 1 }, { id: 2 }])).toEqual({
      status: 'success',
      count: 2,
      data: [{ id: 1 }, { id: 2 }],
    });
  });

  it('creates list responses without changing their existing envelope shape', () => {
    expect(listView([{ id: 1 }])).toEqual({
      status: 'success',
      data: [{ id: 1 }],
    });
  });

  it('preserves action and probe response shapes', () => {
    expect(messageView('Deleted')).toEqual({ status: 'success', message: 'Deleted' });
    expect(probeStatusView(7, { status: 'UP' })).toEqual({
      service_id: 7,
      data: { status: 'UP' },
    });
    expect(probeHistoryView(7, [])).toEqual({ service_id: 7, results: [] });
  });
});
