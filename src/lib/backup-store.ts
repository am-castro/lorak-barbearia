import fs from "fs/promises";
import path from "path";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import {
  getAllowedAdminEmails,
  saveAllowedAdminEmails,
} from "@/lib/admin-auth";
import {
  listAllAppointments,
  type AppointmentRecord,
} from "@/lib/appointments-store";
import {
  getCatalog,
  saveCatalog,
  type CatalogData,
} from "@/lib/catalog-store";
import {
  listCustomers,
  upsertCustomer,
  type CustomerRecord,
} from "@/lib/customers-store";
import { getFirestoreDb } from "@/lib/firebase";
import {
  listGalleryImages,
  type GalleryImageRecord,
} from "@/lib/gallery-store";
import { getFortalezaNow } from "@/lib/schedule";
import {
  getScheduleSettings,
  saveScheduleSettings,
  type BarbershopScheduleSettings,
} from "@/lib/settings-store";

export interface BackupPayload {
  version: number;
  app: "lorak-barbearia";
  exportedAt: string;
  exportedBy: string;
  appointments: AppointmentRecord[];
  customers: CustomerRecord[];
  catalog: CatalogData;
  settings: BarbershopScheduleSettings;
  gallery: GalleryImageRecord[];
  admins: string[];
}

export interface DailyCloudBackupSummary {
  id: string; // "YYYY-MM-DD"
  createdAt: string;
  createdBy: string;
  appointmentsCount: number;
  customersCount: number;
  servicesCount: number;
  barbersCount: number;
}

const BACKUPS_COLLECTION = "backups";
const BACKUP_RETENTION_DAYS = 7;
const LOCAL_BACKUPS_PATH = path.join(process.cwd(), ".local-backups.json");

function subtractDaysFromDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() - days);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function extractDateFromBackupName(name: string): string | null {
  const match = name.match(/(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

async function pruneOldGoogleDriveBackups(
  accessToken: string,
  folderId: string,
  keepFileId: string,
  todayDateStr: string
): Promise<number> {
  const query = encodeURIComponent(
    `'${folderId}' in parents and trashed=false and mimeType='application/json'`
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&orderBy=createdTime%20desc&fields=files(id,name,createdTime)&pageSize=100`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    }
  );
  if (!res.ok) return 0;

  const data = (await res.json()) as {
    files?: Array<{ id: string; name?: string; createdTime?: string }>;
  };
  const files = data.files ?? [];
  const cutoffDateStr = subtractDaysFromDateStr(todayDateStr, BACKUP_RETENTION_DAYS);
  const cutoffMs = Date.now() - BACKUP_RETENTION_DAYS * 24 * 60 * 60 * 1000;

  let keptCount = 1; // keepFileId is already kept
  let prunedCount = 0;

  for (const file of files) {
    if (!file.id || file.id === keepFileId) continue;

    const fileDate = file.name ? extractDateFromBackupName(file.name) : null;
    const isOldByDate = fileDate
      ? fileDate <= cutoffDateStr
      : file.createdTime
        ? new Date(file.createdTime).getTime() <= cutoffMs
        : false;

    if (isOldByDate || keptCount >= BACKUP_RETENTION_DAYS) {
      try {
        const delRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${file.id}`,
          {
            method: "DELETE",
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );
        if (delRes.ok) prunedCount++;
      } catch {
        // ignore individual delete failures
      }
    } else {
      keptCount++;
    }
  }

  return prunedCount;
}

export async function buildBackupPayload(
  exportedBy: string,
  includeGallery = true
): Promise<BackupPayload> {
  const [appointments, customers, catalog, settings, gallery, admins] =
    await Promise.all([
      listAllAppointments(),
      listCustomers(),
      getCatalog(),
      getScheduleSettings(),
      includeGallery ? listGalleryImages() : Promise.resolve([]),
      getAllowedAdminEmails(),
    ]);

  return {
    version: 1,
    app: "lorak-barbearia",
    exportedAt: new Date().toISOString(),
    exportedBy,
    appointments,
    customers,
    catalog,
    settings,
    gallery,
    admins,
  };
}

export async function restoreBackupPayload(
  raw: unknown
): Promise<{
  appointmentsRestored: number;
  customersRestored: number;
  galleryRestored: number;
  servicesRestored: number;
  barbersRestored: number;
}> {
  if (!raw || typeof raw !== "object") {
    throw new Error("Arquivo de backup inválido.");
  }

  const data = raw as Partial<BackupPayload>;
  if (data.app && data.app !== "lorak-barbearia") {
    throw new Error("Este arquivo não é um backup da Lorak Barbearia.");
  }

  const db = getFirestoreDb();
  let appointmentsRestored = 0;
  let customersRestored = 0;
  let galleryRestored = 0;

  if (data.settings && typeof data.settings === "object") {
    await saveScheduleSettings(data.settings);
  }

  let servicesRestored = 0;
  let barbersRestored = 0;
  if (data.catalog && typeof data.catalog === "object") {
    const savedCat = await saveCatalog({
      services: Array.isArray(data.catalog.services)
        ? data.catalog.services
        : undefined,
      barbers: Array.isArray(data.catalog.barbers)
        ? data.catalog.barbers
        : undefined,
    });
    servicesRestored = savedCat.services.length;
    barbersRestored = savedCat.barbers.length;
  }

  if (Array.isArray(data.admins)) {
    await saveAllowedAdminEmails(data.admins.map((e) => String(e ?? "")));
  }

  if (Array.isArray(data.customers)) {
    for (const c of data.customers) {
      if (c && typeof c.phone === "string" && typeof c.name === "string") {
        try {
          await upsertCustomer({
            phone: c.phone,
            name: c.name,
            notes: c.notes ?? "",
          });
          customersRestored++;
        } catch {
          // skip malformed entry
        }
      }
    }
  }

  if (Array.isArray(data.appointments)) {
    if (db) {
      for (const a of data.appointments) {
        if (a && typeof a.id === "string" && a.id.trim()) {
          await setDoc(doc(db, "appointments", a.id), a);
          appointmentsRestored++;
        }
      }
    } else {
      const localPath = path.join(process.cwd(), ".local-appointments.json");
      await fs.writeFile(
        localPath,
        JSON.stringify(data.appointments, null, 2),
        "utf-8"
      );
      appointmentsRestored = data.appointments.length;
    }
  }

  if (Array.isArray(data.gallery) && data.gallery.length > 0) {
    if (db) {
      for (const g of data.gallery) {
        if (g && typeof g.id === "string" && typeof g.imageBase64 === "string") {
          await setDoc(doc(db, "gallery", g.id), g);
          galleryRestored++;
        }
      }
    } else {
      const localPath = path.join(process.cwd(), ".local-gallery.json");
      await fs.writeFile(
        localPath,
        JSON.stringify(data.gallery, null, 2),
        "utf-8"
      );
      galleryRestored = data.gallery.length;
    }
  }

  return {
    appointmentsRestored,
    customersRestored,
    galleryRestored,
    servicesRestored,
    barbersRestored,
  };
}

export async function saveDailyCloudBackup(
  createdBy = "cron-automatico"
): Promise<DailyCloudBackupSummary> {
  const { dateStr } = getFortalezaNow();
  // Exclude large base64 gallery images from Firestore snapshot doc so it always stays well below 1 MiB
  const payload = await buildBackupPayload(createdBy, false);
  const record = {
    id: dateStr,
    createdAt: payload.exportedAt,
    createdBy,
    appointmentsCount: payload.appointments.length,
    customersCount: payload.customers.length,
    servicesCount: payload.catalog.services.length,
    barbersCount: payload.catalog.barbers.length,
    payload,
  };

  const db = getFirestoreDb();
  const cutoffDateStr = subtractDaysFromDateStr(dateStr, BACKUP_RETENTION_DAYS);

  if (db) {
    await setDoc(doc(db, BACKUPS_COLLECTION, dateStr), record);

    // Retention policy: keep at most 7 days and delete backups aged >= 7 days
    try {
      const snap = await getDocs(collection(db, BACKUPS_COLLECTION));
      const allIds = snap.docs
        .map((d) => String(d.data().id ?? d.id))
        .sort((a, b) => b.localeCompare(a));

      let keptCount = 0;
      for (const id of allIds) {
        if (id === dateStr) {
          keptCount++;
          continue;
        }
        const isExpired = /^\d{4}-\d{2}-\d{2}$/.test(id) && id <= cutoffDateStr;
        if (isExpired || keptCount >= BACKUP_RETENTION_DAYS) {
          await deleteDoc(doc(db, BACKUPS_COLLECTION, id)).catch(() => {});
        } else {
          keptCount++;
        }
      }
    } catch {
      // ignore retention cleanup error
    }
  } else {
    let existing: Array<typeof record> = [];
    try {
      const raw = await fs.readFile(LOCAL_BACKUPS_PATH, "utf-8");
      existing = JSON.parse(raw);
    } catch {
      existing = [];
    }
    const filtered = existing
      .filter((b) => b.id !== dateStr && b.id > cutoffDateStr)
      .sort((a, b) => b.id.localeCompare(a.id));
    filtered.unshift(record);
    await fs.writeFile(
      LOCAL_BACKUPS_PATH,
      JSON.stringify(filtered.slice(0, BACKUP_RETENTION_DAYS), null, 2),
      "utf-8"
    );
  }

  return {
    id: record.id,
    createdAt: record.createdAt,
    createdBy: record.createdBy,
    appointmentsCount: record.appointmentsCount,
    customersCount: record.customersCount,
    servicesCount: record.servicesCount,
    barbersCount: record.barbersCount,
  };
}

export async function listDailyCloudBackups(): Promise<
  DailyCloudBackupSummary[]
> {
  const db = getFirestoreDb();
  if (db) {
    const snap = await getDocs(collection(db, BACKUPS_COLLECTION));
    return snap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: String(x.id ?? d.id),
          createdAt: String(x.createdAt ?? ""),
          createdBy: String(x.createdBy ?? ""),
          appointmentsCount: Number(x.appointmentsCount ?? 0),
          customersCount: Number(x.customersCount ?? 0),
          servicesCount: Number(x.servicesCount ?? 0),
          barbersCount: Number(x.barbersCount ?? 0),
        };
      })
      .sort((a, b) => b.id.localeCompare(a.id))
      .slice(0, BACKUP_RETENTION_DAYS);
  }

  try {
    const raw = await fs.readFile(LOCAL_BACKUPS_PATH, "utf-8");
    const list = JSON.parse(raw) as DailyCloudBackupSummary[];
    return list
      .sort((a, b) => b.id.localeCompare(a.id))
      .slice(0, BACKUP_RETENTION_DAYS);
  } catch {
    return [];
  }
}

export async function uploadBackupToGoogleDrive(
  accessToken: string,
  adminEmail: string
): Promise<{
  fileId: string;
  fileName: string;
  webViewLink: string;
  uploadedAt: string;
  prunedCount: number;
}> {
  const { dateStr } = getFortalezaNow();
  const payload = await buildBackupPayload(adminEmail, true);
  const fileName = `lorak-barbearia-backup-${dateStr}.json`;
  const jsonContent = JSON.stringify(payload, null, 2);

  // 1. Find or create folder "Lorak Barbearia Backups" in user's Google Drive
  const folderQuery = encodeURIComponent(
    "name='Lorak Barbearia Backups' and mimeType='application/vnd.google-apps.folder' and trashed=false"
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${folderQuery}&fields=files(id,name)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    }
  );

  if (!searchRes.ok) {
    const errText = await searchRes.text();
    if (errText.includes("accessNotConfigured") || errText.includes("has not been used")) {
      throw new Error(
        "A API do Google Drive ainda não foi ativada no projeto Firebase/Google Cloud (lorak-barbearia). Ative 'Google Drive API' no console do Google Cloud e tente novamente."
      );
    }
    throw new Error(
      "Sessão do Google Drive expirada ou sem permissão. Clique em 'Conectar Google Drive' novamente."
    );
  }

  const searchData = (await searchRes.json()) as {
    files?: Array<{ id: string; name: string }>;
  };
  let folderId = searchData.files?.[0]?.id;

  if (!folderId) {
    const createFolderRes = await fetch(
      "https://www.googleapis.com/drive/v3/files?fields=id",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: "Lorak Barbearia Backups",
          mimeType: "application/vnd.google-apps.folder",
        }),
      }
    );
    if (!createFolderRes.ok) {
      throw new Error("Não foi possível criar a pasta de backups no Google Drive.");
    }
    const createdFolder = (await createFolderRes.json()) as { id: string };
    folderId = createdFolder.id;
  }

  // 2. Check if today's backup file already exists in the folder (update instead of duplicating)
  const existingFileQuery = encodeURIComponent(
    `name='${fileName}' and '${folderId}' in parents and trashed=false`
  );
  const existingFileRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${existingFileQuery}&fields=files(id,webViewLink)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    }
  );
  const existingFileData = existingFileRes.ok
    ? ((await existingFileRes.json()) as {
        files?: Array<{ id: string; webViewLink?: string }>;
      })
    : { files: [] };
  const existingFileId = existingFileData.files?.[0]?.id;

  const boundary = "lorak_backup_boundary_99412";
  const metadata = existingFileId
    ? { name: fileName, mimeType: "application/json" }
    : { name: fileName, mimeType: "application/json", parents: [folderId] };

  const multipartBody = [
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    JSON.stringify(metadata),
    `--${boundary}`,
    "Content-Type: application/json",
    "",
    jsonContent,
    `--${boundary}--`,
  ].join("\r\n");

  const uploadUrl = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart&fields=id,name,webViewLink`
    : "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink";

  const uploadRes = await fetch(uploadUrl, {
    method: existingFileId ? "PATCH" : "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (!uploadRes.ok) {
    throw new Error("Falha ao enviar o arquivo de backup para o Google Drive.");
  }

  const uploaded = (await uploadRes.json()) as {
    id: string;
    name: string;
    webViewLink?: string;
  };
  const uploadedAt = new Date().toISOString();
  const webViewLink =
    uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`;

  // Retention policy: prune Google Drive backups aged >= 7 days or beyond 7 files
  const prunedCount = await pruneOldGoogleDriveBackups(
    accessToken,
    folderId,
    uploaded.id,
    dateStr
  ).catch(() => 0);

  await saveScheduleSettings({
    lastDriveBackupAt: uploadedAt,
    lastDriveBackupEmail: adminEmail,
    lastDriveBackupUrl: webViewLink,
  });

  // Also record daily cloud backup summary in Firestore (with 7-day retention)
  await saveDailyCloudBackup(adminEmail).catch(() => {});

  return {
    fileId: uploaded.id,
    fileName: uploaded.name || fileName,
    webViewLink,
    uploadedAt,
    prunedCount,
  };
}
