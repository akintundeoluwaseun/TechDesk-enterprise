import React, { useMemo, useState } from "react";
import { computeReport, reportToCsv } from "../lib/reports";
import { generateReportPdf } from "../lib/generateReportPdf";
import { downloadCsv } from "../lib/csv";
import { useIsPhone } from "../lib/useIsPhone";
import MobileReports from "../mobile/MobileReports";
import DeskReports from "../desktop/DeskReports";

export default function ReportsPage() {
  const phone = useIsPhone();
  const [filter, setFilter] = useState("30d");
  const report = useMemo(() => computeReport(filter), [filter]);

  function handleDownload() {
    generateReportPdf(report, filter);
  }

  function handleDownloadCsv() {
    downloadCsv(`techdesk-report-${filter}-${new Date().toISOString().slice(0, 10)}.csv`, reportToCsv(report));
  }

  return (
    <>
      {/* A phone gets its own screen; see mobile/MobileReports.jsx. Every
          table on this page is grid-cols-1 below md, which turns each row
          into four unlabelled stacked numbers. */}
      {phone && (
        <MobileReports
          report={report}
          period={filter}
          onPeriod={setFilter}
          onPdf={handleDownload}
          onCsv={handleDownloadCsv}
        />
      )}

    {/* And a desktop gets its own screen too; see desktop/DeskReports.jsx. */}
    {!phone && (
      <DeskReports
        report={report}
        period={filter}
        onPeriod={setFilter}
        onPdf={handleDownload}
        onCsv={handleDownloadCsv}
      />
    )}
    </>
  );
}
