"""APScheduler loop that runs active saved searches on an interval."""

from __future__ import annotations

import logging

from apscheduler.schedulers.blocking import BlockingScheduler

from services.collector import CollectorService

log = logging.getLogger(__name__)


def start_scheduler(service: CollectorService, interval_minutes: int) -> None:
    """Run active searches now, then every `interval_minutes`. Blocks forever."""
    scheduler = BlockingScheduler(timezone="UTC")
    scheduler.add_job(
        service.run_active_searches,
        trigger="interval",
        minutes=interval_minutes,
        next_run_time=None,
    )

    log.info("Running an initial collection before scheduling.")
    service.run_active_searches()

    log.info("Scheduling collection every %d minute(s). Press Ctrl+C to stop.", interval_minutes)
    try:
        scheduler.start()
    except (KeyboardInterrupt, SystemExit):
        log.info("Scheduler stopped.")
