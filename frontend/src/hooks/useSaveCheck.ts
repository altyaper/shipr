import { useMutation } from "@tanstack/react-query";
import { saveCheck, type SaveCheckRequest, type SaveCheckResponse } from "../services/api";

export function useSaveCheck(onSuccess?: (data: SaveCheckResponse) => void, onError?: (err: Error) => void) {
  return useMutation({
    mutationFn: (payload: SaveCheckRequest) => saveCheck(payload),
    onSuccess,
    onError,
  });
}
