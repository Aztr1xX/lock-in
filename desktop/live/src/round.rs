//! A study round with the camera on (camera plan: "Honest timer when you leave" and
//! "Interruption guard").
//!
//! The round clock counts focused time only. When the rules say you've left (15 s with nobody
//! seen), the clock goes back to the moment you left and stops; when you're back (2 s of steady
//! sightings), it carries on from the moment you sat down. So a round can't reward time you
//! weren't there, and leaning out of frame for a few seconds never touches it.
//!
//! Someone else in the room for over 20 s marks that time "interrupted": the clock keeps going
//! (you're still at your desk), and a phone picked up while someone talks to you doesn't count
//! against the round. While the camera can't see (covered or frozen) the clock keeps going too,
//! since that isn't your doing, and the summary says how long it was blind.
//!
//! Times are the session's seconds, the same clock the rules' events use. Leaving is only known
//! 15 s after it happens, so a round still ends on time if you leave in its last 15 seconds.

use crate::rules::{Event, Health};
use serde::Serialize;

/// Why the clock isn't running.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Hold {
    /// You left the frame.
    Away,
    /// You pressed Pause.
    Paused,
}

/// A stretch the clock stood still, and where in the focused time it fell.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct Stop {
    /// Focused seconds when it stopped.
    pub focused_at: f64,
    /// Session time it stopped and how long it stood still.
    pub at: f64,
    pub secs: f64,
    pub why: Hold,
}

/// A phone pickup, at a point in the focused time.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct Pickup {
    pub focused_at: f64,
    pub secs: f64,
}

/// The round right now, for the timer on screen.
#[derive(Debug, Clone, Serialize)]
pub struct RoundState {
    pub planned_secs: f64,
    pub focused_secs: f64,
    /// Why the clock is stopped, if it is, and since when (session time).
    pub hold: Option<Hold>,
    pub hold_since: Option<f64>,
    pub interrupted: bool,
    pub camera_blind: bool,
    pub done: bool,
}

/// How the round went. Only facts the camera saw; grading is the app's.
#[derive(Debug, Clone, Default, Serialize)]
pub struct RoundSummary {
    pub planned_secs: f64,
    pub focused_secs: f64,
    /// Session time from start to end, pauses included.
    pub wall_secs: f64,
    /// "finished", or "stopped" when ended early.
    pub ended: String,
    pub stops: Vec<Stop>,
    pub away_secs: f64,
    pub paused_secs: f64,
    pub pickups: Vec<Pickup>,
    pub phone_secs: f64,
    pub interrupted_secs: f64,
    pub camera_blind_secs: f64,
    pub sips: u32,
    pub slumps: u32,
    pub dark_tip: bool,
}

pub struct RoundClock {
    planned: f64,
    start: f64,
    last: f64,
    focused: f64,
    hold: Option<(Hold, f64)>,
    interrupted_since: Option<f64>,
    blind_since: Option<f64>,
    phone_since: Option<(f64, f64)>,
    done_at: Option<f64>,
    /// Stretches the PC was asleep: never study, a phone pickup or time to take back.
    slept: Vec<(f64, f64)>,
    s: RoundSummary,
}

impl RoundClock {
    pub fn new(planned_secs: f64, t: f64) -> RoundClock {
        RoundClock {
            planned: planned_secs,
            start: t,
            last: t,
            focused: 0.0,
            hold: None,
            interrupted_since: None,
            blind_since: None,
            phone_since: None,
            done_at: None,
            slept: Vec::new(),
            s: RoundSummary {
                planned_secs,
                ..RoundSummary::default()
            },
        }
    }

    pub fn focused(&self) -> f64 {
        self.focused.min(self.planned)
    }

    pub fn running(&self) -> bool {
        self.hold.is_none() && self.done_at.is_none()
    }

    pub fn done(&self) -> bool {
        self.done_at.is_some()
    }

    /// The PC slept from `from` to `to`. Call before the tick that comes after it.
    pub fn slept(&mut self, from: f64, to: f64) {
        self.slept.push((from, to));
    }

    /// Seconds from `from` to `to` that the PC was awake for.
    fn awake(&self, from: f64, to: f64) -> f64 {
        let asleep: f64 = self.slept.iter().map(|&(a, b)| (b.min(to) - a.max(from)).max(0.0)).sum();
        (to - from - asleep).max(0.0)
    }

    /// Moves the clock to `t` and takes the rules' events since the last tick. `paused`: the
    /// Pause button. Returns true the tick the round reaches its planned time.
    pub fn tick(&mut self, t: f64, events: &[Event], paused: bool) -> bool {
        if self.done_at.is_some() {
            return false;
        }
        if self.hold.is_none() {
            self.focused += self.awake(self.last, t);
        }
        self.last = t;
        for e in events {
            self.take(t, e);
        }
        match (paused, self.hold) {
            (true, None) => self.stop_at(t, Hold::Paused, t),
            (false, Some((Hold::Paused, since))) => self.resume(t, since, t, Hold::Paused),
            _ => {}
        }
        if self.focused >= self.planned {
            // The planned time was reached partway through this tick.
            let over = self.focused - self.planned;
            self.focused = self.planned;
            self.finish(t - over, "finished");
            return true;
        }
        false
    }

    fn take(&mut self, t: f64, e: &Event) {
        match *e {
            Event::Away { at } => {
                if self.hold.is_none() {
                    // Take back the time since you left, but never past the round's start or the
                    // end of the last stop.
                    let at = at.max(self.start);
                    self.stop_at(at, Hold::Away, t);
                }
            }
            Event::Back { at, .. } => {
                if let Some((Hold::Away, since)) = self.hold {
                    self.resume(at.max(since), since, t, Hold::Away);
                }
            }
            Event::PhoneStart { at } => {
                if self.interrupted_since.is_none() && self.hold.is_none() {
                    self.phone_since = Some((at, self.focused - self.awake(at, t)));
                }
            }
            Event::PhoneEnd { secs, .. } => {
                if let Some((started, focused_at)) = self.phone_since.take() {
                    let secs = secs.min(self.awake(started, t));
                    self.s.pickups.push(Pickup {
                        focused_at: focused_at.max(0.0),
                        secs,
                    });
                    self.s.phone_secs += secs;
                }
            }
            Event::InterruptStart { at } => {
                self.interrupted_since = Some(at.max(self.start));
                // A pickup that began as someone came in isn't held against you.
                self.phone_since = None;
            }
            Event::InterruptEnd { at, .. } => {
                if let Some(since) = self.interrupted_since.take() {
                    self.s.interrupted_secs += (at - since).max(0.0);
                }
            }
            Event::Health { at, health } => match (health, self.blind_since) {
                (Health::Ok, Some(since)) => {
                    self.s.camera_blind_secs += (at - since).max(0.0);
                    self.blind_since = None;
                }
                (h, None) if h != Health::Ok => self.blind_since = Some(at.max(self.start)),
                _ => {}
            },
            Event::Sip { .. } => self.s.sips += 1,
            Event::Slump { .. } => self.s.slumps += 1,
            Event::DarkTip { .. } => self.s.dark_tip = true,
            Event::PostureNormal { .. } => {}
        }
    }

    /// Stops the clock as of `at` (which may be in the past), seen at `now`.
    fn stop_at(&mut self, at: f64, why: Hold, now: f64) {
        let back = self.awake(at, now);
        self.focused = (self.focused - back).max(0.0);
        self.hold = Some((why, at));
        // A pickup in progress stops with you.
        if let Some((started, focused_at)) = self.phone_since.take() {
            let secs = self.awake(started, at);
            self.s.pickups.push(Pickup { focused_at: focused_at.max(0.0), secs });
            self.s.phone_secs += secs;
        }
    }

    /// Starts the clock again as of `at`, seen at `now`.
    fn resume(&mut self, at: f64, since: f64, now: f64, why: Hold) {
        let secs = (at - since).max(0.0);
        self.s.stops.push(Stop {
            focused_at: self.focused,
            at: since,
            secs,
            why,
        });
        match why {
            Hold::Away => self.s.away_secs += secs,
            Hold::Paused => self.s.paused_secs += secs,
        }
        self.focused += self.awake(at, now);
        self.hold = None;
    }

    fn finish(&mut self, at: f64, ended: &str) {
        if let Some((why, since)) = self.hold {
            self.resume(at.max(since), since, at.max(since), why);
            self.hold = None;
        }
        if let Some(since) = self.interrupted_since.take() {
            self.s.interrupted_secs += (at - since).max(0.0);
        }
        if let Some(since) = self.blind_since.take() {
            self.s.camera_blind_secs += (at - since).max(0.0);
        }
        if let Some((started, focused_at)) = self.phone_since.take() {
            let secs = self.awake(started, at);
            self.s.pickups.push(Pickup { focused_at, secs });
            self.s.phone_secs += secs;
        }
        self.s.ended = ended.into();
        self.s.wall_secs = (at - self.start).max(0.0);
        self.done_at = Some(at);
    }

    /// Ends the round early (Stop pressed, or the camera failed), as of `t`.
    pub fn stop(&mut self, t: f64) {
        if self.done_at.is_none() {
            if self.hold.is_none() {
                self.focused += self.awake(self.last, t);
            }
            self.focused = self.focused.min(self.planned);
            self.finish(t, "stopped");
        }
    }

    pub fn state(&self) -> RoundState {
        RoundState {
            planned_secs: self.planned,
            focused_secs: self.focused(),
            hold: self.hold.map(|h| h.0),
            hold_since: self.hold.map(|h| h.1),
            interrupted: self.interrupted_since.is_some(),
            camera_blind: self.blind_since.is_some(),
            done: self.done_at.is_some(),
        }
    }

    pub fn summary(&self) -> RoundSummary {
        let mut s = self.s.clone();
        s.focused_secs = self.focused();
        s
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Ticks every half second from `from` to `to`, with these events at their times.
    fn run(c: &mut RoundClock, from: f64, to: f64, mut events: Vec<(f64, Event)>) -> bool {
        let mut t = from;
        let mut done = false;
        while t <= to + 1e-9 {
            let now: Vec<Event> = events
                .iter()
                .filter(|(at, _)| *at <= t + 1e-9)
                .map(|(_, e)| e.clone())
                .collect();
            events.retain(|(at, _)| *at > t + 1e-9);
            done |= c.tick(t, &now, false);
            t += 0.5;
        }
        done
    }

    #[test]
    fn counts_focused_time_and_finishes_on_time() {
        let mut c = RoundClock::new(60.0, 0.0);
        assert!(!run(&mut c, 0.0, 59.5, vec![]));
        assert!(run(&mut c, 60.0, 61.0, vec![]));
        let s = c.summary();
        assert_eq!(s.ended, "finished");
        assert!((s.focused_secs - 60.0).abs() < 1e-6 && (s.wall_secs - 60.0).abs() < 1e-6);
    }

    #[test]
    fn leaving_takes_back_the_time_since_you_left_and_returning_carries_on() {
        let mut c = RoundClock::new(600.0, 0.0);
        // Left at 100 s; the rules notice at 115 s. Back sightings from 400 s, confirmed at 402 s.
        run(
            &mut c,
            0.0,
            500.0,
            vec![
                (115.0, Event::Away { at: 100.0 }),
                (402.0, Event::Back { at: 400.0, away_secs: 300.0 }),
            ],
        );
        let st = c.state();
        assert!(st.hold.is_none());
        // 100 s before leaving, then 400..500.
        assert!((st.focused_secs - 200.0).abs() < 0.6, "{}", st.focused_secs);
        let s = c.summary();
        assert_eq!(s.stops.len(), 1);
        assert!((s.stops[0].focused_at - 100.0).abs() < 0.6 && (s.away_secs - 300.0).abs() < 1e-6);
    }

    #[test]
    fn time_the_pc_sleeps_is_not_study() {
        let mut c = RoundClock::new(1500.0, 0.0);
        run(&mut c, 0.0, 100.0, vec![]);
        c.slept(100.0, 10_000.0);
        assert!(!run(&mut c, 10_000.0, 10_050.0, vec![]));
        assert!((c.focused() - 150.0).abs() < 0.6, "{}", c.focused());
    }

    #[test]
    fn leaving_just_before_the_pc_sleeps_only_takes_back_the_time_awake() {
        let mut c = RoundClock::new(1500.0, 0.0);
        run(&mut c, 0.0, 100.0, vec![]);
        c.slept(100.0, 10_000.0);
        run(&mut c, 10_000.0, 10_020.0, vec![(10_010.0, Event::Away { at: 95.0 })]);
        assert!((c.focused() - 95.0).abs() < 0.6, "{}", c.focused());
    }

    #[test]
    fn while_away_the_clock_stands_still() {
        let mut c = RoundClock::new(600.0, 0.0);
        run(&mut c, 0.0, 300.0, vec![(30.0, Event::Away { at: 15.0 })]);
        let st = c.state();
        assert_eq!(st.hold, Some(Hold::Away));
        assert!((st.focused_secs - 15.0).abs() < 0.6);
    }

    #[test]
    fn pause_button_stops_and_starts_the_clock() {
        let mut c = RoundClock::new(600.0, 0.0);
        let mut t = 0.0;
        while t <= 100.0 {
            c.tick(t, &[], (40.0..70.0).contains(&t));
            t += 0.5;
        }
        assert!((c.focused() - 70.0).abs() < 0.6, "{}", c.focused());
        let s = c.summary();
        assert_eq!(s.stops[0].why, Hold::Paused);
        assert!((s.paused_secs - 30.0).abs() < 0.6);
    }

    #[test]
    fn interruptions_keep_the_clock_and_forgive_the_phone() {
        let mut c = RoundClock::new(600.0, 0.0);
        run(
            &mut c,
            0.0,
            200.0,
            vec![
                (70.0, Event::InterruptStart { at: 50.0 }),
                (80.0, Event::PhoneStart { at: 76.0 }),
                (90.0, Event::PhoneEnd { at: 90.0, secs: 14.0 }),
                (120.0, Event::InterruptEnd { at: 120.0, secs: 70.0 }),
                (150.0, Event::PhoneStart { at: 146.0 }),
                (160.0, Event::PhoneEnd { at: 160.0, secs: 14.0 }),
            ],
        );
        let s = c.summary();
        assert!((s.focused_secs - 200.0).abs() < 0.6);
        assert!((s.interrupted_secs - 70.0).abs() < 1e-6);
        assert_eq!(s.pickups.len(), 1, "only the pickup outside the interruption");
        assert!((s.pickups[0].focused_at - 146.0).abs() < 0.6);
    }

    #[test]
    fn a_blind_camera_keeps_the_clock_and_is_reported() {
        let mut c = RoundClock::new(600.0, 0.0);
        run(
            &mut c,
            0.0,
            100.0,
            vec![
                (20.0, Event::Health { at: 20.0, health: Health::Covered }),
                (50.0, Event::Health { at: 50.0, health: Health::Ok }),
            ],
        );
        let s = c.summary();
        assert!((s.focused_secs - 100.0).abs() < 0.6);
        assert!((s.camera_blind_secs - 30.0).abs() < 1e-6);
    }

    #[test]
    fn stopping_early_says_so_and_closes_open_stretches() {
        let mut c = RoundClock::new(600.0, 0.0);
        run(&mut c, 0.0, 100.0, vec![(80.0, Event::Away { at: 65.0 })]);
        c.stop(120.0);
        let s = c.summary();
        assert_eq!(s.ended, "stopped");
        assert!((s.focused_secs - 65.0).abs() < 0.6);
        assert!((s.away_secs - 55.0).abs() < 0.6);
        assert!(c.done() && !c.tick(130.0, &[], false));
    }

    #[test]
    fn the_round_ends_on_time_even_if_you_left_in_its_last_15_seconds() {
        // Leaving is only known 15 s later, so the end isn't held back for it: the round ends at
        // its planned time, and the late "away" changes nothing after.
        let mut c = RoundClock::new(100.0, 0.0);
        let done = run(&mut c, 0.0, 120.0, vec![(105.0, Event::Away { at: 90.0 })]);
        assert!(done);
        assert!((c.summary().focused_secs - 100.0).abs() < 1e-6);
        assert!(c.summary().stops.is_empty());
    }
}
