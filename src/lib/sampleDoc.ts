/** A fictional brief. The questions avoid its wording on purpose, to show search by meaning. */
export const sampleQuestions = [
  'How long can we lose electricity before stock is at risk?',
  'Who gets called at 3 in the morning?',
  'When do we switch back to checking by hand?',
];

export const sampleDoc = {
  name: 'Cold store monitoring brief (sample)',
  text: `# Purpose
This brief describes a monitoring system for a small cold store with six walk-in rooms. Today a member of staff reads a dial thermometer twice a shift and writes the number on a clipboard. Two compressor faults last year were found only when somebody opened a door and noticed soft packaging. The new system replaces the clipboard with sensors that report on their own and raise an alarm early enough for a person to act.

# Sensors and placement
Each room gets three wireless probes: one by the door, one at the evaporator coil and one buried in a container of glycol at the centre of the racking. The glycol probe changes slowly, the way the goods themselves do, so it decides whether product is in danger. The door and coil probes react within a minute and explain why a room is drifting. Probes report every 60 seconds and keep 14 days of readings in their own memory. If the network drops, they send the backlog once it returns, so the record has no gaps.

# Temperature limits
Chilled rooms run between 1 and 4 degrees Celsius. Freezer rooms run at minus 20 and must never rise above minus 15. A reading outside the range for less than ten minutes is logged and ignored, because an open door during a delivery causes it. A glycol reading outside the range for more than ten minutes is an incident. Defrost cycles run at 03:00 and 15:00 and suspend the coil probe limits for 25 minutes.

# Power failure
A full freezer room with its door shut holds a safe temperature for about 18 hours after the supply fails. A chilled room holds for 4 hours. The gateway and the network switch run from a battery that lasts 6 hours, so readings and alarms continue through a typical cut. When the mains returns, compressors restart one at a time, 90 seconds apart, so that the combined starting current does not trip the main breaker.

# Alarms and escalation
An incident first sends a push notification to the shift lead. If nobody acknowledges it within 5 minutes, the system phones the shift lead. After 15 minutes it phones the site manager and the refrigeration contractor together. Between 22:00 and 06:00 the first step is skipped and the on-call engineer is phoned straight away. Every alarm needs a written cause before it can be closed.

# Data and access
Readings are stored for three years, which covers the longest audit window our customers ask for. Records are append only: a correction is added as a new entry beside the original, and nothing can be edited or deleted. Shift staff can see live readings and acknowledge alarms. Only the site manager can change limits, and each change records who made it and why.

# Rollout
The first two weeks cover one chilled room and one freezer, with the clipboard kept running alongside. Staff compare both records at the end of every shift. If the two agree to within half a degree for ten days in a row, the other four rooms follow in a single weekend. The clipboard is retired one month after the last room goes live.

# Going back
We return to manual checks if more than two false alarms reach the phone stage in one week, or if any probe is silent for over an hour without the system noticing. Going back takes one shift: the thermometers stay mounted and calibrated until the end of the first quarter. The decision belongs to the site manager and needs no approval.

# Cost and upkeep
The largest running cost is the contractor's response agreement, not the hardware. Probe batteries last about two years and are all replaced on the same day each spring. Each probe is checked against a certified reference once a year in an ice bath, and one that is off by more than 0.3 degrees is replaced rather than adjusted.`,
};
