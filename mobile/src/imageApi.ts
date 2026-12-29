import { MobileApiClient } from './httpClient';
import { ImageCategory, ImageListResponse, UploadedImage } from './types';

export interface MobileFileInput {
  uri: string;
  name: string;
  type: string;
}

export class ImageMobileApi {
  constructor(private readonly client: MobileApiClient) {}

  /**
   * Multipart image upload for mobile (supports browser/Node Blob/File or React Native { uri, name, type }).
   * Requires JWT login token.
   */
  uploadImage(
    file: Blob | MobileFileInput,
    options?: {
      category?: ImageCategory;
      relatedId?: string;
    }
  ): Promise<{ message: string; image: UploadedImage }> {
    const formData = new FormData();
    formData.append('image', file as unknown as Blob);

    if (options?.category) {
      formData.append('category', options.category);
    }
    if (options?.relatedId) {
      formData.append('relatedId', options.relatedId);
    }

    return this.client.request('/api/images/upload', {
      method: 'POST',
      body: formData,
    });
  }

  /**
   * Fetch paginated list of uploaded images for mobile list view.
   * Requires JWT login token.
   */
  listImages(query?: {
    category?: ImageCategory;
    relatedId?: string;
    page?: number;
    limit?: number;
  }): Promise<ImageListResponse> {
    const params = new URLSearchParams();
    if (query?.category) params.set('category', query.category);
    if (query?.relatedId) params.set('relatedId', query.relatedId);
    if (query?.page !== undefined) params.set('page', String(query.page));
    if (query?.limit !== undefined) params.set('limit', String(query.limit));

    const qs = params.toString();
    return this.client.request(`/api/images${qs ? `?${qs}` : ''}`);
  }

  getImageById(imageId: string): Promise<{ image: UploadedImage }> {
    return this.client.request(`/api/images/${imageId}`);
  }

  deleteImage(imageId: string): Promise<{ message: string }> {
    return this.client.request(`/api/images/${imageId}`, {
      method: 'DELETE',
    });
  }
}
