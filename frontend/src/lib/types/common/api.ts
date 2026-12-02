/** Envelope response standar dari backend API. */
export interface IApiResponse<T> {
  success?: boolean;
  message?: string;
  data?: T | null;
  error?: string | null;
  /** ID unik request dari backend, untuk pelaporan error ke developer. */
  request_id?: string;
}

export type IResponse<T> = IApiResponse<T>;
