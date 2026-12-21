# Windows release signing

[Studio 2 alpha](../STUDIO2.md) uses a separate unsigned workflow. A future signed build must cover the camera DLL, Sender.exe, desktop executable and installer. The following workflow is for 1.x.

The default LazyCue build is unsigned. Hashes detect mismatched downloads but do not authenticate the publisher. For a future release, the [installer workflow](../.github/workflows/windows.yml) supports [Microsoft Artifact Signing](https://github.com/Azure/artifact-signing-action) with GitHub OIDC.

1. Check [service availability and onboarding requirements](https://learn.microsoft.com/azure/artifact-signing/). Complete identity validation and create a public trust certificate profile. This is a separate service and may involve charges.
2. Configure an Azure workload identity for GitHub Actions. Restrict its federated credential to issuer `https://token.actions.githubusercontent.com`, audience `api://AzureADTokenExchange`, subject `repo:deafinicio/LazyCue:ref:refs/heads/main`. Assign the certificate profile signer role at the intended profile only. Protect changes to main and release workflows.
3. Under GitHub Settings → Secrets and variables → Actions → Variables set `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, the regional `SIGN_ENDPOINT`, signing account name `SIGN_ACCOUNT` and certificate profile name `SIGN_PROFILE`. No certificate file, private key or password belongs in this repository.
4. Set `LAZYCUE_SIGN` to the exact string `true` before publishing the next version. Update package.json, package-lock.json, both READMEs, the Windows manager, setup script, UI, workflow and bilingual release notes. Run `npm run check` and `npm run build:demo`. The Unity branch produces an unsigned test artifact only. The main branch publishes the release. If LAZYCUE_SIGN is unset, the workflow honors the previous OVERLAZY_SIGN variable.
5. The Windows job signs LazyCue.exe before packaging and the installer after packaging. Both must have valid Authenticode signatures and timestamps. Failure stops the release. The smoke test runs against the final installer and SHA-256 is calculated after signing.

On a test PC run `Get-AuthenticodeSignature .\LazyCue-Setup-<version>-x64.exe | Format-List Status,SignerCertificate,TimeStamperCertificate` with the actual file name. Confirm the expected publisher and timestamp. [SmartScreen reputation](https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation) is separate from publisher verification.
