# 发布说明

## 当前状态

尚未发布正式 Release；`docs/release-projects.json` 中 `novel-reader-android` 的 `releases` 为空。本地可构建 Debug APK：

```bash
./gradlew :app:assembleDebug
```

## 资产命名

- Tag：`novel-reader-android-vX.Y.Z`（完整 SemVer 三段，与 `app/build.gradle.kts` 的 `versionName` 一致；versionCode 递增）
- APK：`novel-reader-android-vX.Y.Z-release.apk`
- 校验文件：`novel-reader-android-vX.Y.Z-release.apk.sha256`（`shasum -a 256` 输出格式，可被 `shasum -a 256 -c` 校验）

## 签名

CI 发布使用仓库 Secrets：

- `NOVEL_READER_KEYSTORE_BASE64`
- `NOVEL_READER_STORE_PASSWORD`
- `NOVEL_READER_KEY_ALIAS`
- `NOVEL_READER_KEY_PASSWORD`

发布 job 临时还原 keystore 并清理，禁止打印凭据；PR 与普通 push 不读取签名凭据。缺失任一 Secret 时发布 job 明确失败，普通 CI 不受影响。签名材料不提交仓库。

未配置签名时 `:app:assembleRelease` 产出 unsigned APK，不可直接安装；请使用 Debug APK 或配置签名后再发布。

发布前用 `apksigner verify --print-certs` 校验签名，并核对包名 `io.github.zhihengdu.novelreader` 与 versionCode。

## 发布步骤

1. 更新 `CHANGELOG.md`、`app/build.gradle.kts` 版本号，运行全部测试与 lint。
2. 提交并推送，创建 Tag `novel-reader-android-vX.Y.Z`。
3. GitHub Actions `novel-reader-android` 的 release job 校验 SemVer 与 versionName 一致、测试通过后构建签名 APK、生成 `.sha256`、用 `apksigner` 验证并创建 Release。已有同名 Release 不覆盖。
4. 发布后在 `docs/release-projects.json` 的 `projects.novel-reader-android.releases` 登记 `{"tag":"novel-reader-android-vX.Y.Z","version":"X.Y.Z"}`，运行 `python3 scripts/update-release-index.py` 刷新根 README 与 `docs/RELEASES.md` 并提交。
5. 校验 Release 附件与 `.sha256` 链接可访问，不引入其他子项目产物。
