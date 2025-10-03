# data_harmonization.py
import json
import pandas as pd
from datetime import datetime
from typing import Dict, List, Any
import re

class DataHarmonizer:
    def __init__(self):
        self.harmonization_rules = {
            'whatsapp': self.harmonize_whatsapp_data,
            'manual_override': self.harmonize_manual_override,
            'departmental_export': self.harmonize_departmental_export,
            'maintenance_logs': self.harmonize_maintenance_logs,
            'incident_reports': self.harmonize_incident_reports,
            'unknown': self.generic_harmonization
        }
    
    def harmonize_data(self, data_source: str, raw_data: Any) -> Dict:
        """Main harmonization entry point"""
        if data_source in self.harmonization_rules:
            return self.harmonization_rules[data_source](raw_data)
        else:
            return self.generic_harmonization(raw_data)
    
    def harmonize_whatsapp_data(self, whatsapp_export: str) -> Dict:
        """Process WhatsApp chat exports"""
        harmonized_data = {
            'source': 'whatsapp',
            'trainset_communications': [],
            'incidents': [],
            'maintenance_requests': []
        }
        
        # Parse WhatsApp export format
        messages = self.parse_whatsapp_export(whatsapp_export)
        
        for msg in messages:
            # Extract trainset mentions
            trainset_ids = self.extract_trainset_ids(msg['content'])
            
            if trainset_ids:
                for ts_id in trainset_ids:
                    # Classify message type
                    msg_type = self.classify_message_type(msg['content'])
                    
                    if msg_type == 'incident':
                        harmonized_data['incidents'].append({
                            'trainset_id': ts_id,
                            'timestamp': msg['timestamp'],
                            'reporter': msg['sender'],
                            'description': msg['content'],
                            'priority': self.extract_priority(msg['content'])
                        })
                    elif msg_type == 'maintenance':
                        harmonized_data['maintenance_requests'].append({
                            'trainset_id': ts_id,
                            'timestamp': msg['timestamp'],
                            'requester': msg['sender'],
                            'request_type': self.extract_maintenance_type(msg['content']),
                            'description': msg['content']
                        })
                    else:
                        harmonized_data['trainset_communications'].append({
                            'trainset_id': ts_id,
                            'timestamp': msg['timestamp'],
                            'sender': msg['sender'],
                            'content': msg['content']
                        })
        
        return harmonized_data
    
    def harmonize_manual_override(self, override_data: Dict) -> Dict:
        """Process manual override entries"""
        return {
            'source': 'manual_override',
            'trainset_id': self.normalize_trainset_id(override_data.get('trainset_id')),
            'override_type': override_data.get('type', 'general'),
            'reason': override_data.get('reason'),
            'timestamp': self.normalize_timestamp(override_data.get('timestamp')),
            'authorized_by': override_data.get('authorized_by'),
            'expiry': self.normalize_timestamp(override_data.get('expiry')) if override_data.get('expiry') else None,
            'original_data': override_data
        }
    
    def harmonize_departmental_export(self, dept_data: Any) -> Dict:
        """Process various departmental data formats"""
        harmonized = {
            'source': 'departmental_export',
            'department': self.identify_department(dept_data),
            'data_type': self.identify_data_type(dept_data),
            'records': []
        }
        
        # Handle different export formats
        if isinstance(dept_data, pd.DataFrame):
            harmonized['records'] = self.process_dataframe_export(dept_data)
        elif isinstance(dept_data, dict):
            harmonized['records'] = self.process_json_export(dept_data)
        elif isinstance(dept_data, str):
            harmonized['records'] = self.process_text_export(dept_data)
        
        return harmonized
    
    def harmonize_maintenance_logs(self, maintenance_data: Any) -> Dict:
        """Process maintenance log data"""
        harmonized = {
            'source': 'maintenance_logs',
            'records': []
        }
        
        if isinstance(maintenance_data, pd.DataFrame):
            for _, row in maintenance_data.iterrows():
                record = {
                    'trainset_id': self.normalize_trainset_id(row.get('trainset_id')),
                    'maintenance_type': row.get('maintenance_type', 'general'),
                    'description': row.get('description', ''),
                    'technician': row.get('technician', ''),
                    'timestamp': self.normalize_timestamp(row.get('timestamp')),
                    'status': row.get('status', 'completed'),
                    'duration': row.get('duration'),
                    'parts_used': row.get('parts_used', ''),
                    'cost': row.get('cost')
                }
                harmonized['records'].append(record)
        elif isinstance(maintenance_data, str):
            # Parse text-based maintenance logs
            harmonized['records'] = self.parse_maintenance_text(maintenance_data)
        
        return harmonized
    
    def harmonize_incident_reports(self, incident_data: Any) -> Dict:
        """Process incident report data"""
        harmonized = {
            'source': 'incident_reports',
            'records': []
        }
        
        if isinstance(incident_data, pd.DataFrame):
            for _, row in incident_data.iterrows():
                record = {
                    'trainset_id': self.normalize_trainset_id(row.get('trainset_id')),
                    'incident_type': row.get('incident_type', 'general'),
                    'description': row.get('description', ''),
                    'reporter': row.get('reporter', ''),
                    'timestamp': self.normalize_timestamp(row.get('timestamp')),
                    'severity': row.get('severity', 'medium'),
                    'status': row.get('status', 'open'),
                    'location': row.get('location', ''),
                    'resolution': row.get('resolution', '')
                }
                harmonized['records'].append(record)
        
        return harmonized
    
    def generic_harmonization(self, raw_data: Any) -> Dict:
        """Generic harmonization for unknown data types"""
        harmonized = {
            'source': 'unknown',
            'data_type': type(raw_data).__name__,
            'records': []
        }
        
        if isinstance(raw_data, pd.DataFrame):
            harmonized['records'] = raw_data.to_dict('records')
        elif isinstance(raw_data, dict):
            harmonized['records'] = [raw_data]
        elif isinstance(raw_data, list):
            harmonized['records'] = raw_data
        elif isinstance(raw_data, str):
            harmonized['records'] = [{'content': raw_data, 'timestamp': datetime.now()}]
        
        return harmonized
    
    def parse_whatsapp_export(self, export_text: str) -> List[Dict]:
        """Parse WhatsApp export text format"""
        messages = []
        lines = export_text.split('\n')
        
        for line in lines:
            line = line.strip()
            if not line:
                continue
                
            # WhatsApp format: [DD/MM/YYYY, HH:MM:SS] Sender: Message
            match = re.match(r'\[(\d{1,2}/\d{1,2}/\d{4}, \d{1,2}:\d{2}:\d{2})\] ([^:]+): (.+)', line)
            if match:
                timestamp_str, sender, content = match.groups()
                try:
                    timestamp = datetime.strptime(timestamp_str, '%d/%m/%Y, %H:%M:%S')
                except ValueError:
                    timestamp = datetime.now()
                
                messages.append({
                    'timestamp': timestamp,
                    'sender': sender.strip(),
                    'content': content.strip()
                })
        
        return messages
    
    def extract_trainset_ids(self, text: str) -> List[str]:
        """Extract trainset IDs from text using regex"""
        patterns = [
            r'TS-\d+',
            r'Train\s*Set\s*(\d+)',
            r'Trainset\s*(\d+)',
            r'TS\d+'
        ]
        
        trainset_ids = []
        for pattern in patterns:
            matches = re.findall(pattern, text, re.IGNORECASE)
            if pattern in [r'Train\s*Set\s*(\d+)', r'Trainset\s*(\d+)']:
                trainset_ids.extend([f'TS-{match}' for match in matches])
            else:
                trainset_ids.extend(matches)
        
        return list(set(trainset_ids))  # Remove duplicates
    
    def classify_message_type(self, content: str) -> str:
        """Classify message type based on content"""
        incident_keywords = ['fault', 'problem', 'issue', 'breakdown', 'error', 'alarm', 'failure', 'emergency']
        maintenance_keywords = ['maintenance', 'repair', 'service', 'check', 'replace', 'inspect', 'clean']
        
        content_lower = content.lower()
        
        if any(keyword in content_lower for keyword in incident_keywords):
            return 'incident'
        elif any(keyword in content_lower for keyword in maintenance_keywords):
            return 'maintenance'
        else:
            return 'communication'
    
    def extract_priority(self, content: str) -> str:
        """Extract priority from message content"""
        content_lower = content.lower()
        if any(word in content_lower for word in ['urgent', 'emergency', 'critical', 'high']):
            return 'high'
        elif any(word in content_lower for word in ['medium', 'normal']):
            return 'medium'
        elif any(word in content_lower for word in ['low', 'minor']):
            return 'low'
        else:
            return 'medium'
    
    def extract_maintenance_type(self, content: str) -> str:
        """Extract maintenance type from content"""
        content_lower = content.lower()
        if 'brake' in content_lower:
            return 'brake_maintenance'
        elif any(word in content_lower for word in ['door', 'doors']):
            return 'door_maintenance'
        elif any(word in content_lower for word in ['ac', 'air conditioning', 'hvac']):
            return 'hvac_maintenance'
        elif any(word in content_lower for word in ['engine', 'motor']):
            return 'engine_maintenance'
        elif 'clean' in content_lower:
            return 'cleaning'
        else:
            return 'general_maintenance'
    
    def normalize_trainset_id(self, trainset_id: str) -> str:
        """Normalize trainset ID format"""
        if not trainset_id:
            return None
        
        # Convert to standard format: TS-XX
        trainset_id = str(trainset_id).upper().strip()
        
        if re.match(r'TS-\d+', trainset_id):
            return trainset_id
        elif re.match(r'TS\d+', trainset_id):
            return f"TS-{trainset_id[2:]}"
        elif trainset_id.isdigit():
            return f"TS-{trainset_id.zfill(2)}"
        
        return trainset_id
    
    def normalize_timestamp(self, timestamp: Any) -> datetime:
        """Normalize various timestamp formats"""
        if isinstance(timestamp, datetime):
            return timestamp
        elif isinstance(timestamp, str):
            if not timestamp:
                return datetime.now()
            # Try various formats
            formats = [
                '%Y-%m-%d %H:%M:%S',
                '%d/%m/%Y %H:%M:%S',
                '%Y-%m-%dT%H:%M:%S',
                '%d-%m-%Y %H:%M',
                '%Y-%m-%d',
                '%d/%m/%Y'
            ]
            
            for fmt in formats:
                try:
                    return datetime.strptime(timestamp, fmt)
                except ValueError:
                    continue
        
        return datetime.now()  # Fallback
    
    def identify_department(self, data: Any) -> str:
        """Identify department from data structure or content"""
        if isinstance(data, pd.DataFrame):
            columns = [col.lower() for col in data.columns]
            if any('maintenance' in col for col in columns):
                return 'maintenance'
            elif any('incident' in col for col in columns):
                return 'operations'
            elif any('clean' in col for col in columns):
                return 'cleaning'
        return 'unknown'
    
    def identify_data_type(self, data: Any) -> str:
        """Identify data type from structure"""
        if isinstance(data, pd.DataFrame):
            return 'tabular_data'
        elif isinstance(data, dict):
            return 'structured_data'
        elif isinstance(data, str):
            return 'text_data'
        else:
            return 'unknown_data'
    
    def process_dataframe_export(self, df: pd.DataFrame) -> List[Dict]:
        """Process DataFrame exports"""
        records = []
        for _, row in df.iterrows():
            record = row.to_dict()
            # Normalize trainset_id if present
            if 'trainset_id' in record:
                record['trainset_id'] = self.normalize_trainset_id(record['trainset_id'])
            # Normalize timestamps
            for key, value in record.items():
                if 'time' in key.lower() or 'date' in key.lower():
                    record[key] = self.normalize_timestamp(value)
            records.append(record)
        return records
    
    def process_json_export(self, json_data: Dict) -> List[Dict]:
        """Process JSON exports"""
        if isinstance(json_data, list):
            return [self.process_single_record(item) for item in json_data]
        else:
            return [self.process_single_record(json_data)]
    
    def process_text_export(self, text_data: str) -> List[Dict]:
        """Process text exports"""
        lines = text_data.split('\n')
        records = []
        for line in lines:
            line = line.strip()
            if line:
                trainset_ids = self.extract_trainset_ids(line)
                record = {
                    'content': line,
                    'timestamp': datetime.now(),
                    'trainset_ids': trainset_ids
                }
                records.append(record)
        return records
    
    def process_single_record(self, record: Dict) -> Dict:
        """Process a single record"""
        processed = record.copy()
        if 'trainset_id' in processed:
            processed['trainset_id'] = self.normalize_trainset_id(processed['trainset_id'])
        return processed
    
    def parse_maintenance_text(self, text: str) -> List[Dict]:
        """Parse text-based maintenance logs"""
        records = []
        lines = text.split('\n')
        
        for line in lines:
            line = line.strip()
            if not line:
                continue
            
            trainset_ids = self.extract_trainset_ids(line)
            if trainset_ids:
                for ts_id in trainset_ids:
                    record = {
                        'trainset_id': ts_id,
                        'description': line,
                        'timestamp': datetime.now(),
                        'maintenance_type': self.extract_maintenance_type(line),
                        'status': 'logged'
                    }
                    records.append(record)
        
        return records
