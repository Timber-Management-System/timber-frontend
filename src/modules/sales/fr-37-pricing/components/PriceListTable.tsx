"use client";

import { useState } from "react";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";
import { DataTable, tableStyles } from "@/shared/components/ui/DataTable";
import { EmptyState } from "@/shared/components/ui/EmptyState";
import { FilterBar } from "@/shared/components/ui/FilterBar";
import { Icon } from "@/shared/components/ui/Icon";
import { SelectField } from "@/shared/components/ui/SelectField";
import { useT } from "@/web-requirements/wr-08-multi-language";

import type { PriceItem } from "../types/pricing";

interface PriceListTableProps {
  priceList: PriceItem[];
  onEdit: (item: PriceItem) => void;
  onDelete: (id: number) => void;
  onOpenExportModal?: () => void;
  onStatusChange?: (item: PriceItem, action: "submit" | "approve") => void;
}

const GRADE_OPTIONS = [
  { value: "", label: "All grades" },
  { value: "A", label: "Grade A" },
  { value: "B", label: "Grade B" },
  { value: "C", label: "Grade C" },
];

const formatPrice = (amount: number) =>
  `LKR ${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function PriceListTable({
  priceList,
  onEdit,
  onDelete,
  onOpenExportModal,
  onStatusChange,
}: PriceListTableProps) {
  const t = useT();
  const [search, setSearch] = useState("");
  const [grade, setGrade] = useState("");

  const filteredData = priceList.filter((item) => {
    const matchesSearch =
      `${item.species} ${item.grade} ${item.size} ${item.effectiveDate}`
        .toLowerCase()
        .includes(search.toLowerCase());
    return matchesSearch && (!grade || item.grade === grade);
  });

  return (
    <div>
      <FilterBar
        search={{
          label: "Search timber",
          value: search,
          onChange: setSearch,
          placeholder: "Species, grade, size or date",
        }}
        activeCount={grade ? 1 : 0}
        onClear={search || grade ? () => { setSearch(""); setGrade(""); } : undefined}
        summary={t("ui.showing", { count: filteredData.length, total: priceList.length })}
        actions={
          <Button
            variant="secondary"
            leftIcon={<Icon name="download" />}
            onClick={onOpenExportModal ?? (() => window.print())}
          >
            Download PDF
          </Button>
        }
      >
        <SelectField
          label="Grade"
          options={GRADE_OPTIONS}
          value={grade}
          onChange={(e) => setGrade(e.target.value)}
        />
      </FilterBar>

      <DataTable
        caption="Timber price list"
        minWidth={920}
        empty={
          <EmptyState
            icon="search"
            title="No price records found"
            text="Try another timber name, or clear the filters."
          />
        }
      >
        <thead>
          <tr>
            <th scope="col">Timber Species</th>
            <th scope="col">Grade</th>
            <th scope="col">Size</th>
            <th scope="col" className={tableStyles.num}>Unit Price</th>
            <th scope="col">Discount</th>
            <th scope="col" className={tableStyles.num}>Final Price</th>
            <th scope="col">Effective Date</th>
            <th scope="col" className={tableStyles.actions}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {filteredData.map((item) => {
            const finalPrice = item.price - (item.price * item.discount) / 100;
            return (
              <tr key={item.id}>
                <td className={tableStyles.strong}>{item.species}</td>
                <td>
                  <Badge>Grade {item.grade}</Badge>
                </td>
                <td>{item.size}</td>
                <td className={tableStyles.num}>{formatPrice(item.price)}</td>
                <td>{item.discount > 0 ? <Badge tone="warn">{item.discount}% off</Badge> : null}</td>
                <td className={`${tableStyles.num} ${tableStyles.strong}`}>{formatPrice(finalPrice)}</td>
                <td>
                  {item.effectiveDate}{" "}
                  {item.status && (
                    <Badge tone={item.status === "APPROVED" ? "ok" : "neutral"}>{item.status.toLowerCase()}</Badge>
                  )}
                </td>
                <td className={tableStyles.actions}>
                  {(item.status === "DRAFT" || item.status === "REJECTED") && (
                    <Button variant="secondary" size="sm" onClick={() => onStatusChange?.(item, "submit")}>
                      Submit
                    </Button>
                  )}
                  {item.status === "PENDING" && (
                    <Button variant="secondary" size="sm" onClick={() => onStatusChange?.(item, "approve")}>
                      Approve
                    </Button>
                  )}
                  <Button
                    iconOnly
                    variant="ghost"
                    size="sm"
                    aria-label={`Edit ${item.species} grade ${item.grade} price`}
                    title="Edit"
                    onClick={() => onEdit(item)}
                  >
                    <Icon name="edit" />
                  </Button>
                  <Button
                    iconOnly
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete ${item.species} grade ${item.grade} price`}
                    title="Delete"
                    onClick={() => onDelete(item.id)}
                  >
                    <Icon name="close" />
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </DataTable>
    </div>
  );
}
