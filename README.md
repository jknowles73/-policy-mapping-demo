# KU Policy Mapping Demo

A small, phone-friendly demonstration of reviewing policy statements against candidate security controls. This is a public sample-data demo, not a production policy system or compliance assessment.

## Open the app

After GitHub Pages is enabled, the project site should be:

https://jknowles73.github.io/-policy-mapping-demo/

Search or filter the 11 sample requirements, inspect NIST and framework candidates, record review decisions, and export a CSV.

## Source and attribution

The pilot requirements use brief excerpts from Open Security Architecture's information security and acceptable use policy templates. The OSA templates identify their license as CC BY 4.0. OSA mapping data is licensed CC BY-SA 4.0. The sample data links to the pinned OSA revision [e7433259a54f4317dc6c326210fecfc495ae1617](https://github.com/opensecurityarchitecture/osa-data/tree/e7433259a54f4317dc6c326210fecfc495ae1617).

Framework candidate rows are review leads. Check authoritative framework text before deciding coverage. A candidate match is not evidence of implementation, effectiveness, or compliance.

## Privacy

This repository and its Pages site are public. Use only the sample records provided. Do not enter private organizational policy text, personal information, credentials, or implementation evidence.

Review decisions and notes are saved in local storage in the current browser. They are not sent to a server or synchronized to another device. Export the review CSV to retain decisions; clearing browser data removes the locally saved review state.

## Enable GitHub Pages

In this repository, open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, select **main** and **/(root)**, then save. Pages will publish the root `index.html`.

## Files

- `index.html`, `styles.css`, `app.js`: static interface and browser-only review behavior.
- `pilot-data.js`: 11 sample requirements and 18 candidate mappings.

