import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export interface Column<Row> {
  header: string;
  cell: (row: Row) => string;
  isNumber?: boolean;
}

interface DataTableProps<Row> {
  columns: Column<Row>[];
  rows: Row[];
  total: number;
}

export function DataTable<Row>({ columns, rows, total }: DataTableProps<Row>) {
  if (rows.length === 0) {
    return (
      <p className="px-3 py-2 text-muted-foreground">No matching records.</p>
    );
  }

  return (
    <div className="max-h-80 overflow-auto">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map(({ header, isNumber }) => (
              <TableHead
                key={header}
                className={cn("px-3", isNumber && "text-right")}
              >
                {header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow key={index}>
              {columns.map(({ header, cell, isNumber }) => (
                <TableCell
                  key={header}
                  className={cn(
                    "px-3",
                    isNumber
                      ? "text-right tabular-nums"
                      : "min-w-28 whitespace-normal",
                  )}
                >
                  {cell(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {total > rows.length && (
        <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
          Showing the first {rows.length} of {total}.
        </p>
      )}
    </div>
  );
}
