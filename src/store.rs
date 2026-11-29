//! Reportes y estado de trabajos persistidos en el volumen de datos.

use std::fs;
use std::path::PathBuf;
use std::sync::{Mutex, MutexGuard};
use std::time::{SystemTime, UNIX_EPOCH};

use lightmatter::fit::{FitProgressCurve, FitReport, TextFit};

const KEEP: usize = 40;
const KEEP_JOBS: usize = 40;

/// Serializa leer-modificar-escribir sobre el estado de los trabajos. Sin esto, el latido de progreso
/// (que corre en otro hilo cada 2 s) podía reescribir `Running` encima de `Cancelled` o `Completed`.
static JOB_LOCK: Mutex<()> = Mutex::new(());

fn job_lock() -> MutexGuard<'static, ()> {
    JOB_LOCK.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn root_dir() -> PathBuf {
    if let Ok(root) = std::env::var("RESUMA_DATA_DIR") {
        if !root.trim().is_empty() {
            return PathBuf::from(root);
        }
    }
    PathBuf::from("data")
}

fn dir() -> PathBuf {
    root_dir().join("reports")
}

fn jobs_dir() -> PathBuf {
    root_dir().join("jobs")
}

/// 64 bits aleatorios sin dependencias nuevas: `RandomState` se siembra con el azar del sistema.
fn random_u64() -> u64 {
    use std::hash::{BuildHasher, Hasher};
    let mut hasher = std::collections::hash_map::RandomState::new().build_hasher();
    hasher.write_u64(now_nanos() as u64);
    hasher.finish()
}

fn now_nanos() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0)
}

/// Los informes se piden por su identificador, así que no puede ser adivinable (antes: hora + contador).
fn new_id() -> String {
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    format!("fit_{secs:x}_{:016x}", random_u64())
}

fn new_job_id() -> String {
    format!("job_{:x}_{:016x}", now_nanos(), random_u64())
}

pub fn valid_id(id: &str) -> bool {
    let Some(rest) = id.strip_prefix("fit_") else {
        return false;
    };
    !rest.is_empty()
        && rest.len() <= 40
        && !rest.starts_with('_')
        && !rest.ends_with('_')
        && rest.contains('_')
        && rest.chars().all(|c| c.is_ascii_hexdigit() || c == '_')
}

pub fn valid_job_id(id: &str) -> bool {
    let Some(rest) = id.strip_prefix("job_") else {
        return false;
    };
    (rest.len() >= 8 && rest.len() <= 60)
        && !rest.starts_with('_')
        && !rest.ends_with('_')
        && rest.chars().all(|c| c.is_ascii_hexdigit() || c == '_')
}

#[derive(serde::Serialize, serde::Deserialize)]
struct DiskReport {
    source: String,
    report: FitReport,
}

pub struct LoadedReport {
    pub source: String,
    pub report: FitReport,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum JobState {
    Queued,
    Running,
    Completed,
    Failed,
    Cancelled,
}

/// Si un trabajo en cola o en curso no recibe latido, la máquina se detuvo o el proceso murió.
const STALE_ACTIVE_SECS: u64 = 20 * 60;

#[derive(serde::Serialize, serde::Deserialize)]
struct DiskJob {
    id: String,
    source: String,
    options: TextFit,
    state: JobState,
    report_id: Option<String>,
    error: Option<String>,
    #[serde(default)]
    progress_step: Option<usize>,
    #[serde(default)]
    progress_max: Option<usize>,
    #[serde(default)]
    progress_note: Option<String>,
    #[serde(default)]
    progress_curve: Option<FitProgressCurve>,
    #[serde(default)]
    points: Option<usize>,
    created_at: u64,
    updated_at: u64,
}

#[derive(serde::Serialize)]
pub struct JobStatus {
    pub id: String,
    pub state: JobState,
    pub report_id: Option<String>,
    pub error: Option<String>,
    pub progress_step: Option<usize>,
    pub progress_max: Option<usize>,
    pub progress_note: Option<String>,
    pub options: TextFit,
    pub points: Option<usize>,
    pub curve: Option<FitProgressCurve>,
    pub created_at: u64,
    pub updated_at: u64,
}

pub struct FitJob {
    pub source: String,
    pub text: String,
    pub options: TextFit,
}

fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn job_path(folder: &std::path::Path, id: &str) -> PathBuf {
    folder.join(format!("{id}.json"))
}

fn job_input_path(folder: &std::path::Path, id: &str) -> PathBuf {
    folder.join(format!("{id}.input"))
}

fn read_job(id: &str) -> Option<DiskJob> {
    if !valid_job_id(id) {
        return None;
    }
    let bytes = fs::read(job_path(&jobs_dir(), id)).ok()?;
    serde_json::from_slice(&bytes).ok()
}

fn write_job(job: &DiskJob) -> Result<(), String> {
    let folder = jobs_dir();
    fs::create_dir_all(&folder).map_err(|_| "no se pudo crear data/jobs".to_string())?;
    let body = serde_json::to_vec(job).map_err(|_| "no se pudo serializar el trabajo".to_string())?;
    let path = job_path(&folder, &job.id);
    let temp = folder.join(format!("{}.json.tmp", job.id));
    fs::write(&temp, body).map_err(|_| "no se pudo guardar el estado del trabajo".to_string())?;
    fs::rename(temp, path).map_err(|_| "no se pudo actualizar el estado del trabajo".to_string())
}

pub fn create_job(
    requested_id: Option<&str>,
    source: &str,
    text: &str,
    options: &TextFit,
) -> Result<(String, bool), String> {
    let id = requested_id.map(str::to_string).unwrap_or_else(new_job_id);
    if !valid_job_id(&id) {
        return Err("el identificador del trabajo no es válido".into());
    }
    let folder = jobs_dir();
    fs::create_dir_all(&folder).map_err(|_| "no se pudo crear data/jobs".to_string())?;
    let guard = job_lock();
    if job_path(&folder, &id).exists() {
        return Ok((id, false));
    }
    fs::write(job_input_path(&folder, &id), text)
        .map_err(|_| "no se pudo guardar el espectro para el trabajo".to_string())?;
    let timestamp = now();
    let (preview, points) = spectrum_preview(text, 160);
    let job = DiskJob {
        id: id.clone(),
        source: source.to_string(),
        options: options.clone(),
        state: JobState::Queued,
        report_id: None,
        error: None,
        progress_step: None,
        progress_max: None,
        progress_note: None,
        progress_curve: preview.map(|(x, data)| FitProgressCurve {
            x,
            data,
            model: Vec::new(),
            mesh_x: Vec::new(),
            mesh_y: Vec::new(),
            chisq: None,
            resid_rms: None,
        }),
        points: Some(points),
        created_at: timestamp,
        updated_at: timestamp,
    };
    if let Err(error) = write_job(&job) {
        let _ = fs::remove_file(job_input_path(&folder, &id));
        return Err(error);
    }
    drop(guard);
    prune_jobs();
    Ok((id, true))
}

pub fn load_fit_job(id: &str) -> Option<FitJob> {
    let job = read_job(id)?;
    let text = fs::read_to_string(job_input_path(&jobs_dir(), id)).ok()?;
    Some(FitJob {
        source: job.source,
        text,
        options: job.options,
    })
}

pub fn job_status(id: &str) -> Option<JobStatus> {
    reconcile_stale_job(id);
    let job = read_job(id)?;
    Some(JobStatus {
        id: job.id,
        state: job.state,
        report_id: job.report_id,
        error: job.error,
        progress_step: job.progress_step,
        progress_max: job.progress_max,
        progress_note: job.progress_note,
        options: job.options,
        points: job.points,
        curve: job.progress_curve,
        created_at: job.created_at,
        updated_at: job.updated_at,
    })
}

fn spectrum_preview(text: &str, cap: usize) -> (Option<(Vec<f64>, Vec<f64>)>, usize) {
    let mut xs = Vec::new();
    let mut ys = Vec::new();
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    for line in text.lines() {
        let t = line.trim();
        if t.is_empty() || "#*!%".contains(t.chars().next().unwrap_or(' ')) {
            continue;
        }
        // Mismo criterio que `parse_spectrum`, para que la vista previa y el ajuste lean igual.
        let mut parts = lightmatter::fit::split_fields(t).into_iter();
        let Some(a) = parts.next().and_then(|s| s.parse::<f64>().ok()) else { continue };
        let Some(b) = parts.next().and_then(|s| s.parse::<f64>().ok()) else { continue };
        if a.is_finite() && a > 0.0 && b.is_finite() {
            xs.push(a);
            ys.push(b);
        }
    }
    let points = xs.len();
    if points < 2 {
        return (None, points);
    }
    let mut order: Vec<usize> = (0..points).collect();
    order.sort_by(|&i, &j| xs[i].partial_cmp(&xs[j]).unwrap_or(std::cmp::Ordering::Equal));
    let sx: Vec<f64> = order.iter().map(|&i| xs[i]).collect();
    let sy: Vec<f64> = order.iter().map(|&i| ys[i]).collect();
    let stride = (points / cap.max(2)).max(1);
    let mut ox = Vec::new();
    let mut oy = Vec::new();
    let mut last = 0usize;
    for i in (0..points).step_by(stride) {
        ox.push(sx[i]);
        oy.push(sy[i]);
        last = i;
    }
    if last + 1 < points {
        ox.push(sx[points - 1]);
        oy.push(sy[points - 1]);
    }
    (Some((ox, oy)), points)
}

fn update_job(id: &str, state: JobState, report_id: Option<String>, error: Option<String>) -> Result<(), String> {
    let _guard = job_lock();
    update_job_locked(id, state, report_id, error)
}

/// Igual que `update_job`, para quien ya tiene `JOB_LOCK`.
fn update_job_locked(id: &str, state: JobState, report_id: Option<String>, error: Option<String>) -> Result<(), String> {
    let mut job = read_job(id).ok_or_else(|| "no se encontró el trabajo".to_string())?;
    job.state = state;
    job.report_id = report_id;
    job.error = error;
    job.updated_at = now();
    write_job(&job)?;
    if matches!(state, JobState::Completed | JobState::Failed | JobState::Cancelled) {
        let _ = fs::remove_file(job_input_path(&jobs_dir(), id));
        prune_jobs();
    }
    Ok(())
}

pub fn mark_job_running(id: &str) -> Result<(), String> {
    update_job(id, JobState::Running, None, None)
}

pub fn mark_job_completed(id: &str, report_id: &str) -> Result<(), String> {
    update_job(id, JobState::Completed, Some(report_id.to_string()), None)
}

pub fn mark_job_failed(id: &str, error: &str) -> Result<(), String> {
    update_job(id, JobState::Failed, None, Some(error.to_string()))
}

pub fn mark_job_cancelled(id: &str) -> Result<(), String> {
    let _guard = job_lock();
    let job = read_job(id).ok_or_else(|| "no se encontró el trabajo".to_string())?;
    if matches!(job.state, JobState::Completed | JobState::Failed | JobState::Cancelled) {
        return Ok(());
    }
    update_job_locked(
        id,
        JobState::Cancelled,
        None,
        Some("Cancelado.".into()),
    )
}

pub fn set_job_progress(
    id: &str,
    step: usize,
    max: usize,
    note: Option<&str>,
) -> Result<(), String> {
    set_job_progress_curve(id, step, max, note, None)
}

pub fn set_job_progress_curve(
    id: &str,
    step: usize,
    max: usize,
    note: Option<&str>,
    curve: Option<FitProgressCurve>,
) -> Result<(), String> {
    let _guard = job_lock();
    let mut job = read_job(id).ok_or_else(|| "no se encontró el trabajo".to_string())?;
    if !matches!(job.state, JobState::Queued | JobState::Running) {
        return Ok(());
    }
    job.progress_step = Some(step);
    job.progress_max = Some(max);
    if let Some(note) = note {
        job.progress_note = Some(note.to_string());
    }
    if let Some(curve) = curve {
        job.progress_curve = Some(curve);
    }
    job.updated_at = now();
    write_job(&job)
}

pub fn job_is_cancelled(id: &str) -> bool {
    matches!(read_job(id).map(|j| j.state), Some(JobState::Cancelled))
}

fn reconcile_stale_job(id: &str) {
    let _guard = job_lock();
    let Some(job) = read_job(id) else { return };
    if !matches!(job.state, JobState::Queued | JobState::Running) {
        return;
    }
    let age = now().saturating_sub(job.updated_at);
    if age <= STALE_ACTIVE_SECS {
        return;
    }
    let _ = update_job_locked(
        id,
        JobState::Failed,
        None,
        Some(
            "El análisis se interrumpió (sin latido: la máquina se detuvo o el proceso terminó). Cancela o vuelve a enviarlo."
                .into(),
        ),
    );
}

fn prune_jobs() {
    let folder = jobs_dir();
    let Ok(entries) = fs::read_dir(&folder) else { return };
    let mut completed = entries
        .flatten()
        .filter(|entry| entry.path().extension().and_then(|ext| ext.to_str()) == Some("json"))
        .filter_map(|entry| {
            let bytes = fs::read(entry.path()).ok()?;
            let job: DiskJob = serde_json::from_slice(&bytes).ok()?;
            matches!(job.state, JobState::Completed | JobState::Failed | JobState::Cancelled)
                .then_some((job.updated_at, job.id))
        })
        .collect::<Vec<_>>();
    if completed.len() <= KEEP_JOBS {
        return;
    }
    completed.sort_by_key(|(updated_at, _)| *updated_at);
    let remove_count = completed.len().saturating_sub(KEEP_JOBS);
    for (_, id) in completed.into_iter().take(remove_count) {
        let _ = fs::remove_file(job_path(&folder, &id));
        let _ = fs::remove_file(job_input_path(&folder, &id));
    }
}

pub fn save_report(source: &str, report: &FitReport) -> Result<String, String> {
    let folder = dir();
    fs::create_dir_all(&folder).map_err(|_| "no se pudo crear data/reports".to_string())?;
    let id = new_id();
    let body = serde_json::to_vec(&DiskReport {
        source: source.to_string(),
        report: report.clone(),
    })
    .map_err(|_| "no se pudo serializar el ajuste".to_string())?;
    let path = folder.join(format!("{id}.json"));
    fs::write(&path, body).map_err(|_| "no se pudo guardar el ajuste".to_string())?;
    prune(&folder);
    Ok(id)
}

pub fn load_report(id: &str) -> Option<LoadedReport> {
    if !valid_id(id) {
        return None;
    }
    let path = dir().join(format!("{id}.json"));
    let bytes = fs::read(path).ok()?;
    let saved: DiskReport = serde_json::from_slice(&bytes).ok()?;
    Some(LoadedReport {
        source: saved.source,
        report: saved.report,
    })
}

fn prune(folder: &std::path::Path) {
    let Ok(entries) = fs::read_dir(folder) else {
        return;
    };
    let mut files: Vec<_> = entries
        .filter_map(|e| e.ok())
        .filter(|e| e.path().extension().and_then(|x| x.to_str()) == Some("json"))
        .filter_map(|e| {
            let modified = e.metadata().ok()?.modified().ok()?;
            Some((modified, e.path()))
        })
        .collect();
    if files.len() <= KEEP {
        return;
    }
    files.sort_by_key(|(t, _)| *t);
    let extra = files.len() - KEEP;
    for (_, path) in files.into_iter().take(extra) {
        let _ = fs::remove_file(path);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::Ordering;

    /// El latido de progreso no debe resucitar un trabajo cancelado.
    #[test]
    fn progress_writes_never_undo_a_cancel() {
        let dir = std::env::temp_dir().join(format!("lm_store_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        std::env::set_var("RESUMA_DATA_DIR", &dir);
        let text = "10 0.5\n20 0.6\n30 0.7\n";
        let (id, created) = create_job(None, "t", text, &TextFit::default()).expect("crear");
        assert!(created);
        mark_job_running(&id).expect("running");
        let stop = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
        let worker = {
            let (id, stop) = (id.clone(), stop.clone());
            std::thread::spawn(move || {
                let mut n = 0;
                while !stop.load(Ordering::Relaxed) {
                    let _ = set_job_progress(&id, n, 100, Some("x"));
                    n += 1;
                }
            })
        };
        std::thread::sleep(std::time::Duration::from_millis(50));
        mark_job_cancelled(&id).expect("cancel");
        std::thread::sleep(std::time::Duration::from_millis(100));
        stop.store(true, Ordering::Relaxed);
        worker.join().expect("hilo");
        assert_eq!(job_status(&id).expect("estado").state, JobState::Cancelled);
        let _ = fs::remove_dir_all(&dir);
    }
}

#[cfg(test)]
mod id_tests {
    use super::*;

    #[test]
    fn generated_ids_are_valid_and_distinct() {
        let ids: Vec<String> = (0..50).map(|_| new_id()).collect();
        let jobs: Vec<String> = (0..50).map(|_| new_job_id()).collect();
        assert!(ids.iter().all(|i| valid_id(i)));
        assert!(jobs.iter().all(|i| valid_job_id(i)));
        let mut sorted = ids.clone();
        sorted.sort();
        sorted.dedup();
        assert_eq!(sorted.len(), ids.len());
    }
}
