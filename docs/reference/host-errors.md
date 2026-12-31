# 宿主错误码参考（151 个）

本页由 `contract/host-error-codes.json` 自动生成。脚本推荐通过 `elecon.errors.*` 构造语义错误；遇到 `errors.isHostError(err)` 时必须原样重抛，严禁静默吞掉。

## `account_*`（14）

- `account_attempt_invalid`
- `account_attempt_limit`
- `account_event_limit`
- `account_interactive_fallback`
- `account_invalid_event`
- `account_invalid_input`
- `account_invalid_request`
- `account_manual_login_required`
- `account_not_declared`
- `account_password_unavailable`
- `account_recovery_blocked`
- `account_silent_unavailable`
- `account_storage_failed`
- `account_storage_invalid`

## `adapter_*`（1）

- `adapter_failed`

## `app_*`（11）

- `app_tunnel_authentication_required`
- `app_tunnel_cancelled`
- `app_tunnel_connection_failed`
- `app_tunnel_dns_failed`
- `app_tunnel_internal_error`
- `app_tunnel_invalid_configuration`
- `app_tunnel_not_authorized`
- `app_tunnel_required`
- `app_tunnel_timeout`
- `app_tunnel_tls_failed`
- `app_tunnel_unavailable`

## `asset_*`（5）

- `asset_not_found`
- `asset_path_invalid`
- `asset_range_invalid`
- `asset_read_failed`
- `asset_read_limit`

## `authentication_*`（2）

- `authentication_required`
- `authentication_timeout`

## `browser_*`（10）

- `browser_closed`
- `browser_failed`
- `browser_interaction_invalid`
- `browser_interaction_invalid_result`
- `browser_interaction_limit`
- `browser_navigation_blocked`
- `browser_navigation_changed`
- `browser_not_loaded`
- `browser_result_limit`
- `browser_unavailable`

## `capability_*`（2）

- `capability_missing`
- `capability_not_declared`

## `concurrent_*`（1）

- `concurrent_request_limit`

## `configuration_*`（1）

- `configuration_required`

## `credential_*`（2）

- `credential_descriptor_conflict`
- `credential_scope_mismatch`

## `data_*`（6）

- `data_conflict`
- `data_invalid_request`
- `data_limit`
- `data_not_declared`
- `data_persist_failed`
- `data_unavailable`

## `device_*`（7）

- `device_input_busy`
- `device_input_invalid_request`
- `device_input_invalid_result`
- `device_input_limit`
- `device_input_permission_denied`
- `device_input_timeout`
- `device_input_unavailable`

## `execution_*`（1）

- `execution_failed`

## `fetch_*`（1）

- `fetch_failed`

## `file_*`（6）

- `file_transfer_busy`
- `file_transfer_failed`
- `file_transfer_invalid_handle`
- `file_transfer_invalid_request`
- `file_transfer_limit`
- `file_transfer_unavailable`

## `header_*`（1）

- `header_size_limit`

## `host_*`（2）

- `host_call_limit`
- `host_failed`

## `identity_*`（2）

- `identity_inactive`
- `identity_mismatch`

## `input_*`（6）

- `input_busy`
- `input_cancelled`
- `input_invalid_request`
- `input_invalid_result`
- `input_limit`
- `input_unavailable`

## `invalid_*`（9）

- `invalid_browser_operation`
- `invalid_credential_identity`
- `invalid_credential_key`
- `invalid_credential_namespace`
- `invalid_credential_operation`
- `invalid_credential_options`
- `invalid_credential_value`
- `invalid_fetch`
- `invalid_limits`

## `invocation_*`（1）

- `invocation_cancelled`

## `js_*`（3）

- `js_cpu_timeout`
- `js_memory_limit`
- `js_stack_overflow`

## `localization_*`（2）

- `localization_invalid_arguments`
- `localization_invalid_key`

## `module_*`（1）

- `module_not_available`

## `network_*`（1）

- `network_denied`

## `non_*`（1）

- `non_json_output`

## `output_*`（1）

- `output_limit`

## `params_*`（1）

- `params_limit`

## `process_*`（1）

- `process_request_limit`

## `redirect_*`（1）

- `redirect_limit`

## `request_*`（4）

- `request_body_limit`
- `request_count_limit`
- `request_limit`
- `request_timeout`

## `response_*`（2）

- `response_body_limit`
- `response_header_limit`

## `scanner_*`（6）

- `scanner_busy`
- `scanner_invalid_request`
- `scanner_invalid_result`
- `scanner_limit`
- `scanner_permission_denied`
- `scanner_unavailable`

## `scheduler_*`（1）

- `scheduler_queue_limit`

## `schema_*`（2）

- `schema_unsupported`
- `schema_validation_failed`

## `script_*`（3）

- `script_business_error`
- `script_timeout`
- `script_update_required`

## `session_*`（10）

- `session_dependency_cycle`
- `session_derivation_blocked`
- `session_handler_missing`
- `session_interaction_required`
- `session_lease_not_acquired`
- `session_provider_missing`
- `session_scope_invalidated`
- `session_storage_invalid`
- `session_storage_unavailable`
- `session_verification_failed`

## `signing_*`（2）

- `signing_binding_mismatch`
- `signing_invalid`

## `source_*`（2）

- `source_response_invalid`
- `source_unavailable`

## `tlsn_*`（11）

- `tlsn_busy`
- `tlsn_cancelled`
- `tlsn_connection_failed`
- `tlsn_http_status_refused`
- `tlsn_internal_error`
- `tlsn_invalid_request`
- `tlsn_protocol_failed`
- `tlsn_response_too_large`
- `tlsn_set_cookie_refused`
- `tlsn_timeout`
- `tlsn_unavailable`

## `unsupported_*`（1）

- `unsupported_encoding`

## `wall_*`（1）

- `wall_timeout`

## `websocket_*`（3）

- `websocket_failed`
- `websocket_invalid_request`
- `websocket_unavailable`
