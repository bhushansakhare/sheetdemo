<?php
// ============================================
// API: Proxy to opensheet.elk.sh
// ============================================
// Accepts ?sheet_id=...&sheet_name=Sheet1
// Returns:
//   success → { rows: [...], count, columns }
//   failure → { error, hint, upstream, kind }  (HTTP 502)
// Used by the public dashboard + the admin add/edit flows.

require_once __DIR__ . '/../config/auth.php';

$sheetId   = trim($_GET['sheet_id']   ?? '');
$sheetName = trim($_GET['sheet_name'] ?? 'Sheet1');
if ($sheetName === '') $sheetName = 'Sheet1';

// If a full URL was passed, try to extract the ID.
if ($sheetId && strpos($sheetId, 'http') === 0) {
    $sheetId = extract_sheet_id($sheetId);
}

if (!$sheetId) {
    json_response([
        'error'    => 'Missing or invalid sheet_id',
        'hint'     => 'Paste a full Google Sheet URL or a 40+ character sheet ID.',
        'upstream' => '',
        'kind'     => 'bad_id',
    ], 400);
}

/**
 * Single fetch to opensheet.elk.sh. Returns
 *   ['ok' => bool, 'raw' => string|false, 'http' => int, 'curl_err' => string]
 */
function open_sheet_fetch($sheetId, $tab) {
    $url = 'https://opensheet.elk.sh/' . rawurlencode($sheetId) . '/' . rawurlencode($tab);
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_TIMEOUT        => 15,
        CURLOPT_USERAGENT      => 'SheetDashboard/1.0',
    ]);
    $raw      = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr  = curl_error($ch);
    curl_close($ch);
    return ['raw' => $raw, 'http' => $httpCode, 'curl_err' => $curlErr];
}

/** Did opensheet tell us the tab was wrong? */
function is_tab_not_found_error($raw, $httpCode) {
    if ($httpCode >= 400) return true;
    if (!$raw) return false;
    $data = json_decode($raw, true);
    if (!is_array($data) || !isset($data['error'])) return false;
    $e = strtolower($data['error']);
    return strpos($e, 'unable to parse range') !== false
        || strpos($e, 'not found') !== false
        || strpos($e, 'does not exist') !== false;
}

// --- First attempt: user-specified (or default "Sheet1") tab name ---
$res = open_sheet_fetch($sheetId, $sheetName);
$raw = $res['raw']; $httpCode = $res['http']; $curlErr = $res['curl_err'];
$actualTab = $sheetName;

// --- Fallback: try the first tab by numeric index ("1") ---
// opensheet.elk.sh supports tab numbers: /{sheetId}/1 fetches the first tab
// regardless of its actual name.
if ($raw !== false && is_tab_not_found_error($raw, $httpCode) && $sheetName !== '1') {
    $fb = open_sheet_fetch($sheetId, '1');
    if ($fb['raw'] !== false && !is_tab_not_found_error($fb['raw'], $fb['http'])) {
        $raw      = $fb['raw'];
        $httpCode = $fb['http'];
        $curlErr  = $fb['curl_err'];
        $actualTab = '1';  // first tab was used as fallback
    }
}

/**
 * Classifies an upstream opensheet error message into a user-facing
 * message + hint. Returns ['error' => ..., 'hint' => ..., 'kind' => ...].
 */
function classify_opensheet_error($upstream, $httpCode) {
    $u = strtolower((string) $upstream);

    if (strpos($u, 'permission') !== false || strpos($u, 'private') !== false) {
        return [
            'error' => 'This sheet is private',
            'hint'  => 'Make your Google Sheet public: Share → "Anyone with the link can view".',
            'kind'  => 'private',
        ];
    }
    if (strpos($u, 'unable to parse range') !== false
        || strpos($u, 'not found') !== false
        || strpos($u, 'does not exist') !== false
        || strpos($u, 'invalid') !== false) {
        return [
            'error' => 'Invalid Sheet Name or Sheet Not Public',
            'hint'  => 'Edit the dashboard and set the exact tab name shown at the bottom of your Google Sheet. Also make sure the sheet is shared as "Anyone with the link".',
            'kind'  => 'tab_not_found',
        ];
    }
    if ($httpCode === 404) {
        return [
            'error' => 'Sheet not found',
            'hint'  => 'Double-check the Google Sheet URL is correct.',
            'kind'  => 'not_found',
        ];
    }
    return [
        'error' => 'Unable to load data',
        'hint'  => 'The sheet could not be fetched. Make sure the URL is correct and the sheet is public.',
        'kind'  => 'unknown',
    ];
}

if ($raw === false) {
    json_response([
        'error'    => 'Unable to reach Google Sheets service',
        'hint'     => 'Check your server\'s internet connection and try again.',
        'upstream' => $curlErr,
        'kind'     => 'network',
    ], 502);
}

// opensheet returns 200 even for logical errors — the body may be {"error":"..."}
$data = json_decode($raw, true);

if ($httpCode >= 400 || (is_array($data) && isset($data['error']))) {
    $upstream = is_array($data) && isset($data['error'])
        ? $data['error']
        : ('HTTP ' . $httpCode . ': ' . substr($raw, 0, 240));
    $info = classify_opensheet_error($upstream, $httpCode);
    json_response([
        'error'    => $info['error'],
        'hint'     => $info['hint'],
        'upstream' => $upstream,
        'kind'     => $info['kind'],
    ], 502);
}

if (!is_array($data)) {
    json_response([
        'error'    => 'Invalid response from data service',
        'hint'     => 'Try again in a moment.',
        'upstream' => substr((string) $raw, 0, 240),
        'kind'     => 'bad_json',
    ], 502);
}

json_response([
    'rows'     => $data,
    'count'    => count($data),
    'columns'  => !empty($data) ? array_keys($data[0]) : [],
    'used_tab' => $actualTab,        // handy for debugging / UI hint
]);
