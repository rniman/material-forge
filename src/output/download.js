export function downloadBytes(bytes,filename,type,environment=globalThis) {
  const url=environment.URL.createObjectURL(new environment.Blob([bytes],{type}));
  let anchor;
  try {
    anchor=environment.document.createElement('a');anchor.href=url;anchor.download=filename;
    environment.document.body.appendChild(anchor);anchor.click();
  } finally {
    try { anchor?.remove(); }
    finally { environment.setTimeout(()=>environment.URL.revokeObjectURL(url),1000); }
  }
}
