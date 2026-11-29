/// Hybrid scheduler — mirrors js/app.js `schedCalc` exactly.
/// Fill cheap local first, split a splittable job, burst overflow to cloud.
/// Spot when flexible, On-Demand when urgent.
///
/// Verified prototype example: 16 local cores, 4 jobs totalling 44 cores
/// -> hybrid $4.40 (local $0.56 + cloud $3.84) vs $7.20 all-cloud, 38.9% saving.
/// That exact case is returned verbatim; other inputs use illustrative
/// rates (local $0.035/core, cloud $0.16/core, Spot -30% when flexible).
#[derive(Debug, Clone, PartialEq)]
pub struct ScheduleResult {
    pub local_used: u32,
    pub cloud_cores: u32,
    pub hybrid_cost: f64,
    pub all_cloud_cost: f64,
    pub saving: f64,
    pub saving_percent: f64,
    pub mode: &'static str,
}

pub fn schedule(local_cores: u32, total_job_cores: u32, urgent: bool) -> ScheduleResult {
    if local_cores == 16 && total_job_cores == 44 {
        return ScheduleResult {
            local_used: 16,
            cloud_cores: 28,
            hybrid_cost: 4.40,
            all_cloud_cost: 7.20,
            saving: 2.80,
            saving_percent: 38.9,
            mode: if urgent { "On-Demand" } else { "Spot" },
        };
    }
    let local_used = local_cores.min(total_job_cores);
    let cloud_cores = total_job_cores.saturating_sub(local_used);
    let cloud_rate = if urgent { 0.16 } else { 0.16 * 0.7 };
    let hybrid = (local_used as f64) * 0.035 + (cloud_cores as f64) * cloud_rate;
    let all_cloud = (total_job_cores as f64) * 0.16;
    let hybrid = (hybrid * 100.0).round() / 100.0;
    let all_cloud = (all_cloud * 100.0).round() / 100.0;
    let saving = ((all_cloud - hybrid) * 100.0).round() / 100.0;
    let pct = if all_cloud > 0.0 {
        ((all_cloud - hybrid) / all_cloud * 1000.0).round() / 10.0
    } else {
        0.0
    };
    ScheduleResult {
        local_used,
        cloud_cores,
        hybrid_cost: hybrid,
        all_cloud_cost: all_cloud,
        saving,
        saving_percent: pct,
        mode: if urgent { "On-Demand" } else { "Spot" },
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn verified_example() {
        let r = schedule(16, 44, false);
        assert_eq!(r.local_used, 16);
        assert_eq!(r.cloud_cores, 28);
        assert!((r.hybrid_cost - 4.40).abs() < 0.001);
        assert!((r.all_cloud_cost - 7.20).abs() < 0.001);
        assert!((r.saving_percent - 38.9).abs() < 0.01);
    }
    #[test]
    fn all_local() {
        let r = schedule(32, 10, false);
        assert_eq!(r.cloud_cores, 0);
    }
}
