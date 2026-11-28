import Papa from "papaparse";
import ExcelJS from "exceljs";
import { parsePriceToSmallestUnit } from "@/lib/currency";
import { MAX_IMPORT_ROWS, sanitizeImageUrl } from "@/lib/validation";

export interface ParsedImportRow {
  rowNumber: number;
  category: string;
  itemName: string;
  description: string;
  pricePaise: number;
  isVeg: boolean;
  isAvailable: boolean;
  imageUrl: string | null;
}

export interface ImportRowError {
  rowNumber: number;
  field: string;
  message: string;
}

export interface ImportValidationResult {
  totalRows: number;
  validRows: ParsedImportRow[];
  errors: ImportRowError[];
  duplicateWarnings: string[];
}

export const SAMPLE_ROWS = [
  {
    category: "Starters",
    item_name: "Paneer Tikka",
    description: "Char-grilled cottage cheese with spices",
    price: "249.50",
    veg: "Y",
    available: "Y",
    image_url: "",
  },
  {
    category: "Starters",
    item_name: "Crispy Corn",
    description: "Golden sweet corn tossed with chilli & spring onions",
    price: "199.00",
    veg: "Y",
    available: "Y",
    image_url: "",
  },
  {
    category: "Mains",
    item_name: "Smoked Butter Chicken",
    description: "Tandoori chicken simmered in rich tomato gravy",
    price: "399.00",
    veg: "N",
    available: "Y",
    image_url: "",
  },
  {
    category: "Beverages",
    item_name: "Fresh Lime Soda",
    description: "Sweet or salted sparkling refresher",
    price: "95.00",
    veg: "Y",
    available: "Y",
    image_url: "",
  },
];

export function buildSampleCsv(): string {
  return Papa.unparse(SAMPLE_ROWS, {
    columns: [
      "category",
      "item_name",
      "description",
      "price",
      "veg",
      "available",
      "image_url",
    ],
  });
}

export async function buildSampleXlsx(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Menu Import");
  sheet.columns = [
    { header: "category", key: "category", width: 20 },
    { header: "item_name", key: "item_name", width: 28 },
    { header: "description", key: "description", width: 42 },
    { header: "price", key: "price", width: 12 },
    { header: "veg", key: "veg", width: 10 },
    { header: "available", key: "available", width: 12 },
    { header: "image_url", key: "image_url", width: 30 },
  ];
  for (const row of SAMPLE_ROWS) {
    sheet.addRow(row);
  }
  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

function parseBoolYN(
  raw: string | undefined,
  defaultVal: boolean | null
): boolean | null {
  const val = (raw ?? "").trim().toUpperCase();
  if (!val) return defaultVal;
  if (val === "Y" || val === "YES" || val === "TRUE" || val === "1") return true;
  if (val === "N" || val === "NO" || val === "FALSE" || val === "0") return false;
  return null;
}

function normalizeHeaders(
  record: Record<string, unknown>
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(record)) {
    const key = k.trim().toLowerCase().replace(/\s+/g, "_");
    out[key] = v == null ? "" : String(v).trim();
  }
  return out;
}

export async function parseAndValidateImportFile(
  buffer: Buffer,
  filename: string
): Promise<ImportValidationResult> {
  const lower = filename.toLowerCase();
  let rawRows: Array<Record<string, string>> = [];

  if (lower.endsWith(".csv")) {
    const text = buffer.toString("utf-8");
    const parsed = Papa.parse<Record<string, unknown>>(text, {
      header: true,
      skipEmptyLines: true,
    });
    rawRows = parsed.data.map(normalizeHeaders);
  } else if (lower.endsWith(".xlsx")) {
    const wb = new ExcelJS.Workbook();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await wb.xlsx.load(buffer as any);
    const sheet = wb.worksheets[0];
    if (!sheet) {
      return {
        totalRows: 0,
        validRows: [],
        errors: [{ rowNumber: 1, field: "file", message: "Workbook has no worksheet." }],
        duplicateWarnings: [],
      };
    }
    const headers: string[] = [];
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) {
        row.eachCell((cell, colNumber) => {
          headers[colNumber] = String(cell.value ?? "")
            .trim()
            .toLowerCase()
            .replace(/\s+/g, "_");
        });
      } else {
        const obj: Record<string, string> = {};
        let hasValue = false;
        row.eachCell((cell, colNumber) => {
          const h = headers[colNumber];
          if (!h) return;
          const v = cell.text ? cell.text.trim() : String(cell.value ?? "").trim();
          if (v) hasValue = true;
          obj[h] = v;
        });
        if (hasValue) rawRows.push(obj);
      }
    });
  } else {
    return {
      totalRows: 0,
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          field: "file",
          message: "Only .csv or .xlsx files are allowed.",
        },
      ],
      duplicateWarnings: [],
    };
  }

  if (rawRows.length > MAX_IMPORT_ROWS) {
    return {
      totalRows: rawRows.length,
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          field: "file",
          message: `Maximum ${MAX_IMPORT_ROWS} rows allowed per upload (received ${rawRows.length}).`,
        },
      ],
      duplicateWarnings: [],
    };
  }

  const validRows: ParsedImportRow[] = [];
  const errors: ImportRowError[] = [];
  const seenKeys = new Set<string>();
  const duplicateWarnings: string[] = [];

  rawRows.forEach((row, index) => {
    const rowNumber = index + 2; // 1-based + header row
    const category = row.category || "";
    const itemName = row.item_name || row.name || "";
    const description = row.description || "";
    const rawPrice = row.price || "";
    const rawVeg = row.veg;
    const rawAvailable = row.available;
    const rawImage = row.image_url || "";

    let rowHasError = false;

    if (!category) {
      errors.push({
        rowNumber,
        field: "category",
        message: "Missing category name.",
      });
      rowHasError = true;
    }

    if (!itemName) {
      errors.push({
        rowNumber,
        field: "item_name",
        message: "Missing item name.",
      });
      rowHasError = true;
    }

    const pricePaise = parsePriceToSmallestUnit(rawPrice);
    if (pricePaise === null) {
      errors.push({
        rowNumber,
        field: "price",
        message: rawPrice
          ? `Invalid price "${rawPrice}". Expected a non-negative number.`
          : "Missing price.",
      });
      rowHasError = true;
    }

    const isVeg = parseBoolYN(rawVeg, null);
    if (isVeg === null) {
      errors.push({
        rowNumber,
        field: "veg",
        message: `Invalid veg value "${rawVeg || ""}". Expected Y or N.`,
      });
      rowHasError = true;
    }

    const isAvailable = parseBoolYN(rawAvailable, true);
    if (isAvailable === null) {
      errors.push({
        rowNumber,
        field: "available",
        message: `Invalid available value "${rawAvailable}". Expected Y or N.`,
      });
      rowHasError = true;
    }

    const sanitizedImg = rawImage ? sanitizeImageUrl(rawImage) : null;
    if (rawImage && !sanitizedImg) {
      errors.push({
        rowNumber,
        field: "image_url",
        message: "Invalid image URL.",
      });
      rowHasError = true;
    }

    if (!rowHasError && pricePaise !== null && isVeg !== null && isAvailable !== null) {
      const dedupeKey = `${category.toLowerCase()}::${itemName.toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) {
        duplicateWarnings.push(
          `Row ${rowNumber}: Duplicate item "${itemName}" in category "${category}".`
        );
      }
      seenKeys.add(dedupeKey);

      validRows.push({
        rowNumber,
        category,
        itemName,
        description,
        pricePaise,
        isVeg,
        isAvailable,
        imageUrl: sanitizedImg,
      });
    }
  });

  return {
    totalRows: rawRows.length,
    validRows,
    errors,
    duplicateWarnings,
  };
}
