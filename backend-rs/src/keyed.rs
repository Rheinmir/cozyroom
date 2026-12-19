//! Per-key async locks: the equivalent of Go's singleflight for "only one task generates
//! file X; concurrent callers wait, then re-check whether X now exists".
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use tokio::sync::{Mutex as AsyncMutex, OwnedMutexGuard};

#[derive(Default)]
pub struct KeyedLocks(Mutex<HashMap<String, Arc<AsyncMutex<()>>>>);

impl KeyedLocks {
    pub async fn lock(&self, key: &str) -> OwnedMutexGuard<()> {
        let m = {
            let mut map = self.0.lock().unwrap();
            map.retain(|_, v| Arc::strong_count(v) > 1 || v.try_lock().is_err());
            map.entry(key.to_string()).or_default().clone()
        };
        m.lock_owned().await
    }
}
