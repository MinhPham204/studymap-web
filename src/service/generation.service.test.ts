import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GenerationJobService } from './generation.service';
import axiosInstance from './axios-instance';

vi.mock('./axios-instance');

describe('GenerationJobService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('submitGeneration', () => {
    it('should submit a generation request with required fields', async () => {
      const mockResponse = {
        data: {
          code: 1000,
          data: {
            jobId: 'job-123',
            statusUrl: '/ai/jobs/job-123',
            createdAt: '2026-05-11T10:00:00Z'
          }
        }
      };

      vi.mocked(axiosInstance.post).mockResolvedValue(mockResponse);

      const request = { topic: 'Learn React' };
      const result = await GenerationJobService.submitGeneration(request);

      expect(axiosInstance.post).toHaveBeenCalledWith(
        '/ai/ai',
        expect.objectContaining({
          scope: 'ROADMAP',
          mode: 'GENERATE',
          options: expect.objectContaining({
            topic: 'Learn React',
            maxNodes: 15,
          }),
        })
      );
      expect(result.data.data.jobId).toBe('job-123');
    });

    it('should include optional fields when provided', async () => {
      const mockResponse = { data: { code: 1000, data: {} } };
      vi.mocked(axiosInstance.post).mockResolvedValue(mockResponse);

      const request = {
        topic: 'Learn Vue',
        description: 'Complete guide',
        maxNodes: 20,
      };

      await GenerationJobService.submitGeneration(request);

      expect(axiosInstance.post).toHaveBeenCalledWith(
        '/ai/ai',
        expect.objectContaining({
          options: expect.objectContaining({
            description: 'Complete guide',
            maxNodes: 20,
          }),
        })
      );
    });
  });

  describe('getJobStatus', () => {
    it('should fetch job status by jobId', async () => {
      const mockResponse = {
        data: {
          code: 1000,
          data: {
            jobId: 'job-123',
            status: 'PROCESSING',
            progress: 50
          }
        }
      };

      vi.mocked(axiosInstance.get).mockResolvedValue(mockResponse);

      const result = await GenerationJobService.getJobStatus('job-123');

      expect(axiosInstance.get).toHaveBeenCalledWith('/ai/jobs/job-123');
      expect(result.data.data.status).toBe('PROCESSING');
    });

    it('should handle non-existent job', async () => {
      const error = new Error('404 Not Found');
      vi.mocked(axiosInstance.get).mockRejectedValue(error);

      expect(GenerationJobService.getJobStatus('invalid-id')).rejects.toThrow('404 Not Found');
    });
  });

  describe('getUserJobs', () => {
    it('should fetch user jobs with default pagination', async () => {
      const mockResponse = {
        data: {
          code: 1000,
          data: {
            jobs: [{ jobId: 'job-1', status: 'COMPLETED' }],
            total: 1
          }
        }
      };

      vi.mocked(axiosInstance.get).mockResolvedValue(mockResponse);

      await GenerationJobService.getUserJobs();

      expect(axiosInstance.get).toHaveBeenCalledWith('/ai/jobs', {
        params: { limit: 20, page: 0 }
      });
    });

    it('should support custom pagination and status filter', async () => {
      const mockResponse = { data: { code: 1000, data: { jobs: [], total: 0 } } };
      vi.mocked(axiosInstance.get).mockResolvedValue(mockResponse);

      await GenerationJobService.getUserJobs({ limit: 10, page: 1, status: 'FAILED' });

      expect(axiosInstance.get).toHaveBeenCalledWith('/ai/jobs', {
        params: { limit: 10, page: 1, status: 'FAILED' }
      });
    });
  });

  describe('retryGeneration', () => {
    it('should retry a failed generation', async () => {
      const mockResponse = {
        data: {
          code: 1000,
          data: {
            jobId: 'job-retry-456',
            statusUrl: '/ai/jobs/job-retry-456'
          }
        }
      };

      vi.mocked(axiosInstance.post).mockResolvedValue(mockResponse);

      const result = await GenerationJobService.retryGeneration('job-123');

      expect(axiosInstance.post).toHaveBeenCalledWith('/ai/jobs/job-123/retry');
      expect(result.data.data.jobId).toBe('job-retry-456');
    });
  });
});
