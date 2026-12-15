import Axios from "@/lib/ApiConfig";
import { getErrorMessage } from "./http-error";
import type {
  ApiResult,
  CheckInResult,
  CheckOutResult,
  DiffParagraph,
  LockStatus,
  VersionDetail,
  VersionEntry,
} from "@/types/agreement";

export async function fetchCaseDetails(caseId: string) {
  try {
    const { data } = await Axios.get(`/cases/${caseId}`);
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: getErrorMessage(error, "Failed to load version history."),
    };
  }
}

export async function fetchAllVersions(
  caseId: string,
): Promise<ApiResult<VersionEntry[]>> {
  try {
    const { data } = await Axios.get<VersionEntry[]>(
      `/agreement/${caseId}/document/all-versions`,
    );
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: getErrorMessage(error, "Failed to load version history."),
    };
  }
}

export async function fetchVersionDetail(
  caseId: string,
  versionId: string,
): Promise<ApiResult<VersionDetail>> {
  try {
    const { data } = await Axios.get<VersionDetail>(
      `/agreement/${caseId}/document/${versionId}/detail`,
    );
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: getErrorMessage(error, "Failed to load this version."),
    };
  }
}

/**
 * Download a version's Word file or PDF.
 *
 * The bytes come from the API rather than from the bucket URL in the version
 * detail. Opening that URL could not work: the call needed to `await` the
 * detail first, which costs the click's user activation and gets the
 * `window.open` blocked, and the objects carry no `Content-Disposition`, so
 * the PDF would open in a viewer rather than save. Fetching here also means a
 * failure arrives as an error we can show instead of a tab we cannot see into.
 */
export async function downloadVersionFile(
  caseId: string,
  versionId: string,
  kind: "docx" | "pdf",
): Promise<ApiResult<{ blob: Blob; fileName: string }>> {
  try {
    const response = await Axios.get<Blob>(
      `/agreement/${caseId}/document/${versionId}/download/${kind}`,
      // The API reads the file from storage before sending it, so allow longer
      // than the client's usual 20 seconds.
      { responseType: "blob", timeout: 60_000 },
    );

    // Honour the filename the server sent, so the saved file matches the
    // version it came from rather than being named by the client.
    const disposition = String(response.headers?.["content-disposition"] ?? "");
    const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1];
    const plainName = /filename="?([^";]+)"?/i.exec(disposition)?.[1];
    const fileName = utf8
      ? decodeURIComponent(utf8)
      : (plainName ?? `agreement.${kind}`);

    return { success: true, data: { blob: response.data, fileName } };
  } catch (error) {
    // An error response to a blob request arrives as a Blob, so the message
    // has to be read out of it before getErrorMessage can see it.
    const data = (error as { response?: { data?: unknown } })?.response?.data;
    if (data instanceof Blob) {
      try {
        const parsed = JSON.parse(await data.text());
        if (parsed?.message) {
          return {
            success: false,
            error: Array.isArray(parsed.message)
              ? parsed.message.join(", ")
              : String(parsed.message),
          };
        }
      } catch {
        // Not JSON; fall through to the generic message.
      }
    }
    return {
      success: false,
      error: getErrorMessage(
        error,
        `Couldn't download the ${kind === "pdf" ? "PDF" : "Word file"}.`,
      ),
    };
  }
}

/** Hand a downloaded file to the browser to save. */
export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoked on the next tick: Safari cancels the download if the object URL
  // disappears while the click is still being handled.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export async function fetchLockStatus(
  caseId: string,
): Promise<ApiResult<LockStatus>> {
  try {
    const { data } = await Axios.get<LockStatus>(
      `/agreement/${caseId}/document/lawyer/lock-status`,
    );
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: getErrorMessage(error, "Failed to load check-out status."),
    };
  }
}

export async function checkOutDocument(
  caseId: string,
): Promise<ApiResult<CheckOutResult>> {
  try {
    const { data } = await Axios.post<CheckOutResult>(
      `/agreement/${caseId}/document/lawyer/checkout`,
    );
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: getErrorMessage(error, "Failed to check out the document."),
    };
  }
}

export async function releaseCheckout(
  caseId: string,
): Promise<ApiResult<{ success: boolean }>> {
  try {
    const { data } = await Axios.post<{ success: boolean }>(
      `/agreement/${caseId}/document/lawyer/release`,
    );
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: getErrorMessage(error, "Failed to check in the document."),
    };
  }
}

export async function checkInDocument(
  caseId: string,
  file: File,
  amendmentSummary: string[],
): Promise<ApiResult<CheckInResult>> {
  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("amendmentSummary", JSON.stringify(amendmentSummary));

    const { data } = await Axios.post<CheckInResult>(
      `/agreement/${caseId}/document/lawyer/checkin`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: getErrorMessage(error, "Failed to upload the new version."),
    };
  }
}

export async function compareDocumentVersions(
  caseId: string,
  versionA: string,
  versionB: string,
): Promise<ApiResult<DiffParagraph[]>> {
  try {
    const { data } = await Axios.get<DiffParagraph[]>(
      `/agreement/${caseId}/document/compare`,
      { params: { versionA, versionB } },
    );
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: getErrorMessage(error, "Failed to compare versions."),
    };
  }
}

export async function generateUserAgreement(
  caseId: string,
): Promise<ApiResult<{ success?: boolean }>> {
  try {
    const { data } = await Axios.post(`/agreement/${caseId}/document/generate`);
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: getErrorMessage(
        error,
        "Couldn't generate the agreement right now. Please try again.",
      ),
    };
  }
}
