# Changes

## 2.1.0

- **Purity already applied:** `cnviz_report.py --purity-already-applied [PERCENT]` for log2 values that are already
  corrected for tumor purity (give the purity-adjusted `.cnr`). The report shows the purity as text that can't be
  edited, and doesn't correct the data again. See the README.
- **JavaScript library:** `cnviz-<version>.js` shows a case inside your own web app, from CNVkit text or JSON rows.
  See "Showing CNViz in your own web app" in the README.
- **Plotly logo removed:** the plot toolbar no longer shows the Plotly logo. In 2.0.0 it linked to plotly.com when
  clicked (no case data was sent). CNViz's own documentation didn't mention this link.
- **License notices:** the offline file, report files, library and website now include the license notices of
  plotly.js and React, as their licenses require.
- **Pop-ups** open at the click position even inside apps that move or scale CNViz's container.
- **Demo case:** homozygous SNPs on every chromosome, as in real allele-frequency data.
- **cnviz.com/#about** opens the About page directly.
