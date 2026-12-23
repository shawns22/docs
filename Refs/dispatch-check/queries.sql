-- @clock
SELECT CURRENT_TIMESTAMP AS dm_now, SYS_EXTRACT_UTC(CURRENT_TIMESTAMP) AS dm_utc FROM DUAL;

-- @events
SELECT o.event_type, o.event_key, o.event_id, o.created_at AS event_created_at,
       o.published_at AS kafka_published_at, o.status AS outbox_status,
       o.publish_attempts, o.last_error_message, o.topic_name,
       i.partition_no, i.offset_no, i.received_at AS inbox_received_at, i.status AS inbox_status
FROM FLIGHT.fp_event_outbox o
LEFT JOIN FLIGHT.fp_event_inbox i ON i.event_id=o.event_id
 AND i.consumer_code='JUDGEMENT_TASK_WORKER'
WHERE o.partition_key='TASK_ID_HERE' AND o.event_type IN ('TASK_CREATED','STEP_DISPATCHED')
ORDER BY o.created_at, o.event_id;

-- @stage
SELECT m.task_id, t.status AS task_status, t.current_phase, m.status AS step_status,
       m.created_time AS step_created_by_dm, m.next_run_time,
       src.task_id AS source_task_id, st.status AS source_task_status, src.shared_stage_result_id
FROM FLIGHT.fp_task_step m
JOIN FLIGHT.fp_judgement_task t ON t.task_id=m.task_id
LEFT JOIN FLIGHT.fp_task_step src ON src.step_id=m.shared_stage_source_step_id
LEFT JOIN FLIGHT.fp_judgement_task st ON st.task_id=src.task_id
WHERE m.task_id=TASK_ID_HERE AND m.step_type='STAGE_ANALYSIS';

-- @attempts
SELECT a.attempt_id, a.attempt_no, a.status, a.created_time, a.started_time,
       a.finished_time, a.error_code, a.claim_deadline_time, a.execution_deadline_time
FROM FLIGHT.fp_task_execution_attempt a JOIN FLIGHT.fp_task_step s ON s.step_id=a.step_id
WHERE a.task_id=TASK_ID_HERE AND s.step_type='STAGE_ANALYSIS'
ORDER BY a.attempt_no;
