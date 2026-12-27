// Read cell values only. Keep workbook links, formulas and macros inactive.
function readWorkbook(bytes) {
  let size = 0;
  const files = fflate.unzipSync(bytes, {
    filter(file) {
      if (
        !/^xl\/(workbook.xml|_rels\/workbook.xml.rels|sharedStrings.xml|worksheets\/sheet\d+\.xml)$/.test(
          file.name,
        )
      )
        return false;
      size += file.originalSize;
      if (size > 32 * 1024 * 1024) throw Error("badList");
      return true;
    },
  });
  function xml(path) {
    const text = fflate.strFromU8(files[path]);
    if (text.includes("<!DOCTYPE")) throw Error("badList");
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.querySelector("parsererror")) throw Error("badList");
    return doc;
  }
  const shared = files["xl/sharedStrings.xml"]
    ? Array.from(
        xml("xl/sharedStrings.xml").querySelectorAll("si"),
        (node) => node.textContent,
      )
    : [];
  const sheets = Array.from(xml("xl/workbook.xml").querySelectorAll("sheet"));
  const primary = sheets.find(
    (sheet) => sheet.getAttribute("name") === "فهرست IP تست",
  );
  const links = Array.from(
    xml("xl/_rels/workbook.xml.rels").querySelectorAll("Relationship"),
  );
  return (primary ? [primary] : sheets).map((sheet) => {
    const link = links.find(
      (item) => item.getAttribute("Id") === sheet.getAttribute("r:id"),
    );
    const path = new URL(
      link.getAttribute("Target"),
      "https://local.invalid/xl/",
    ).pathname.slice(1);
    const rows = [];
    for (const row of xml(path).querySelectorAll("sheetData row")) {
      const cells = [];
      for (const cell of row.querySelectorAll("c")) {
        const column = cell.getAttribute("r").match(/^[A-Z]{1,3}/)[0];
        let index = 0;
        for (const letter of column)
          index = index * 26 + letter.charCodeAt(0) - 64;
        const value = cell.querySelector("v")?.textContent || "";
        const type = cell.getAttribute("t");
        cells[index - 1] =
          type === "s"
            ? shared[Number(value)] || ""
            : type === "inlineStr"
              ? cell.querySelector("is")?.textContent || ""
              : value;
      }
      if (cells.some(Boolean)) rows.push(cells);
    }
    return rows;
  });
}
