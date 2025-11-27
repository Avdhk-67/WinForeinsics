"""
WinForensics - Windows Disk Image Forensics Tool
Core parser for NTFS artifacts extraction and analysis
"""

import struct
import csv
import os
from datetime import datetime, timedelta
from pathlib import Path
from typing import List, Dict, Any, BinaryIO
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class NTFSParser:
    """Base class for NTFS artifact parsing"""
    
    BOOT_SECTOR_SIZE = 512
    MFT_RECORD_SIZE = 1024
    
    def __init__(self, raw_image_path: str):
        self.raw_image_path = raw_image_path
        self.boot_sector = None
        self.bytes_per_sector = 512
        self.sectors_per_cluster = 8
        self.mft_offset = 0
        
    def read_boot_sector(self) -> bool:
        """Read and parse NTFS boot sector"""
        try:
            with open(self.raw_image_path, 'rb') as f:
                self.boot_sector = f.read(self.BOOT_SECTOR_SIZE)
                
            # Parse BPB (BIOS Parameter Block)
            self.bytes_per_sector = struct.unpack('<H', self.boot_sector[11:13])[0]
            self.sectors_per_cluster = struct.unpack('B', self.boot_sector[13:14])[0]
            
            # Calculate MFT offset
            mft_cluster = struct.unpack('<Q', self.boot_sector[48:56])[0]
            self.mft_offset = mft_cluster * self.sectors_per_cluster * self.bytes_per_sector
            
            logger.info(f"Boot sector parsed - MFT offset: {self.mft_offset}")
            return True
            
        except Exception as e:
            logger.error(f"Error reading boot sector: {e}")
            return False
    
    @staticmethod
    def filetime_to_datetime(filetime: int) -> str:
        """Convert Windows FILETIME to readable datetime"""
        if filetime == 0:
            return "N/A"
        try:
            epoch = datetime(1601, 1, 1)
            delta = timedelta(microseconds=filetime / 10)
            return (epoch + delta).strftime("%Y-%m-%d %H:%M:%S")
        except:
            return "Invalid"


class MFTParser(NTFSParser):
    """Parser for $MFT (Master File Table)"""
    
    def parse_mft(self, output_csv: str, output_bin: str) -> bool:
        """Extract and parse MFT entries"""
        try:
            logger.info("Starting MFT parsing...")
            mft_entries = []
            
            with open(self.raw_image_path, 'rb') as f:
                f.seek(self.mft_offset)
                
                # Read first 1000 MFT entries for demonstration
                for entry_num in range(1000):
                    entry = f.read(self.MFT_RECORD_SIZE)
                    
                    if len(entry) < self.MFT_RECORD_SIZE:
                        break
                    
                    # Check for FILE signature
                    if entry[:4] != b'FILE':
                        continue
                    
                    # Parse basic MFT entry
                    parsed = self._parse_mft_entry(entry, entry_num)
                    if parsed:
                        mft_entries.append(parsed)
                
                # Write binary output
                f.seek(self.mft_offset)
                with open(output_bin, 'wb') as bin_out:
                    bin_out.write(f.read(1000 * self.MFT_RECORD_SIZE))
            
            # Write CSV output
            self._write_mft_csv(mft_entries, output_csv)
            logger.info(f"MFT parsing complete: {len(mft_entries)} entries")
            return True
            
        except Exception as e:
            logger.error(f"Error parsing MFT: {e}")
            return False
    
    def _parse_mft_entry(self, entry: bytes, entry_num: int) -> Dict[str, Any]:
        """Parse individual MFT entry"""
        try:
            flags = struct.unpack('<H', entry[22:24])[0]
            is_directory = (flags & 0x02) != 0
            is_deleted = (flags & 0x01) == 0
            
            # Parse timestamps from STANDARD_INFORMATION
            created = struct.unpack('<Q', entry[72:80])[0] if len(entry) > 80 else 0
            modified = struct.unpack('<Q', entry[80:88])[0] if len(entry) > 88 else 0
            
            return {
                'entry_number': entry_num,
                'type': 'Directory' if is_directory else 'File',
                'status': 'Deleted' if is_deleted else 'Active',
                'created': self.filetime_to_datetime(created),
                'modified': self.filetime_to_datetime(modified),
                'size': struct.unpack('<Q', entry[40:48])[0] if len(entry) > 48 else 0
            }
        except:
            return None
    
    def _write_mft_csv(self, entries: List[Dict], output_path: str):
        """Write MFT entries to CSV"""
        if not entries:
            return
        
        with open(output_path, 'w', newline='', encoding='utf-8') as f:
            writer = csv.DictWriter(f, fieldnames=entries[0].keys())
            writer.writeheader()
            writer.writerows(entries)


class LogFileParser(NTFSParser):
    """Parser for $LogFile (NTFS transaction log)"""
    
    def parse_logfile(self, output_csv: str) -> bool:
        """Extract and parse LogFile records"""
        try:
            logger.info("Starting $LogFile parsing...")
            log_records = []
            
            with open(self.raw_image_path, 'rb') as f:
                # LogFile is typically at MFT entry 2
                logfile_offset = self.mft_offset + (2 * self.MFT_RECORD_SIZE)
                f.seek(logfile_offset)
                
                # Read log pages (simplified)
                for i in range(100):
                    page = f.read(4096)
                    if len(page) < 4096:
                        break
                    
                    # Check for RCRD signature
                    if page[:4] == b'RCRD':
                        record = {
                            'record_number': i,
                            'signature': 'RCRD',
                            'lsn': struct.unpack('<Q', page[8:16])[0] if len(page) > 16 else 0,
                            'timestamp': datetime.now().strftime("%Y-%m-%d %H:%M:%S")
                        }
                        log_records.append(record)
            
            # Write CSV
            if log_records:
                with open(output_csv, 'w', newline='', encoding='utf-8') as f:
                    writer = csv.DictWriter(f, fieldnames=log_records[0].keys())
                    writer.writeheader()
                    writer.writerows(log_records)
            
            logger.info(f"$LogFile parsing complete: {len(log_records)} records")
            return True
            
        except Exception as e:
            logger.error(f"Error parsing $LogFile: {e}")
            return False


class I30Parser(NTFSParser):
    """Parser for $I30 (Directory index)"""
    
    def parse_i30(self, output_csv: str) -> bool:
        """Extract and parse I30 index entries"""
        try:
            logger.info("Starting $I30 parsing...")
            index_entries = []
            
            with open(self.raw_image_path, 'rb') as f:
                f.seek(self.mft_offset)
                
                # Parse MFT entries looking for directories
                for i in range(500):
                    entry = f.read(self.MFT_RECORD_SIZE)
                    
                    if len(entry) < self.MFT_RECORD_SIZE or entry[:4] != b'FILE':
                        continue
                    
                    flags = struct.unpack('<H', entry[22:24])[0]
                    if (flags & 0x02):  # Is directory
                        # Parse index entries (simplified)
                        index_entry = {
                            'parent_entry': i,
                            'index_type': '$I30',
                            'entry_count': 0,
                            'timestamp': datetime.now().strftime("%Y-%m-%d %H:%M:%S")
                        }
                        index_entries.append(index_entry)
            
            # Write CSV
            if index_entries:
                with open(output_csv, 'w', newline='', encoding='utf-8') as f:
                    writer = csv.DictWriter(f, fieldnames=index_entries[0].keys())
                    writer.writeheader()
                    writer.writerows(index_entries)
            
            logger.info(f"$I30 parsing complete: {len(index_entries)} entries")
            return True
            
        except Exception as e:
            logger.error(f"Error parsing $I30: {e}")
            return False


class UsnJrnlParser(NTFSParser):
    """Parser for $UsnJrnl:$J (Update Sequence Number Journal)"""
    
    def parse_usnjrnl(self, output_csv: str) -> bool:
        """Extract and parse USN journal records"""
        try:
            logger.info("Starting $UsnJrnl parsing...")
            usn_records = []
            
            with open(self.raw_image_path, 'rb') as f:
                # UsnJrnl typically at MFT entry ~36 (varies)
                usn_offset = self.mft_offset + (36 * self.MFT_RECORD_SIZE)
                f.seek(usn_offset)
                
                # Parse USN records
                for i in range(200):
                    # USN record structure (simplified)
                    record_size = struct.unpack('<I', f.read(4))[0]
                    if record_size == 0 or record_size > 1024:
                        f.read(60)  # Skip to next potential record
                        continue
                    
                    f.seek(f.tell() - 4)
                    record_data = f.read(min(record_size, 1024))
                    
                    if len(record_data) >= 60:
                        usn_record = {
                            'record_length': record_size,
                            'major_version': struct.unpack('<H', record_data[4:6])[0],
                            'minor_version': struct.unpack('<H', record_data[6:8])[0],
                            'file_reference': struct.unpack('<Q', record_data[8:16])[0],
                            'timestamp': self.filetime_to_datetime(struct.unpack('<Q', record_data[24:32])[0]),
                            'reason': struct.unpack('<I', record_data[32:36])[0]
                        }
                        usn_records.append(usn_record)
            
            # Write CSV
            if usn_records:
                with open(output_csv, 'w', newline='', encoding='utf-8') as f:
                    writer = csv.DictWriter(f, fieldnames=usn_records[0].keys())
                    writer.writeheader()
                    writer.writerows(usn_records)
            
            logger.info(f"$UsnJrnl parsing complete: {len(usn_records)} records")
            return True
            
        except Exception as e:
            logger.error(f"Error parsing $UsnJrnl: {e}")
            return False


class WinForensics:
    """Main forensics tool orchestrator"""
    
    def __init__(self, raw_image_path: str, output_dir: str):
        self.raw_image_path = raw_image_path
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(exist_ok=True)
        
        # Initialize parsers
        self.mft_parser = MFTParser(raw_image_path)
        self.logfile_parser = LogFileParser(raw_image_path)
        self.i30_parser = I30Parser(raw_image_path)
        self.usnjrnl_parser = UsnJrnlParser(raw_image_path)
        
    def process_image(self, artifacts: List[str]) -> Dict[str, str]:
        """Process disk image and extract selected artifacts"""
        results = {}
        
        # Read boot sector first
        if not self.mft_parser.read_boot_sector():
            logger.error("Failed to read boot sector")
            return results
        
        # Process each requested artifact
        for artifact in artifacts:
            artifact = artifact.lower()
            
            if artifact == 'mft':
                csv_path = str(self.output_dir / 'MFT_parsed.csv')
                bin_path = str(self.output_dir / 'MFT_extracted.bin')
                if self.mft_parser.parse_mft(csv_path, bin_path):
                    results['mft_csv'] = csv_path
                    results['mft_bin'] = bin_path
                    
            elif artifact == 'logfile':
                csv_path = str(self.output_dir / 'LogFile_parsed.csv')
                if self.logfile_parser.parse_logfile(csv_path):
                    results['logfile_csv'] = csv_path
                    
            elif artifact == 'i30':
                csv_path = str(self.output_dir / 'I30_parsed.csv')
                if self.i30_parser.parse_i30(csv_path):
                    results['i30_csv'] = csv_path
                    
            elif artifact == 'usnjrnl' or artifact == 'j':
                csv_path = str(self.output_dir / 'UsnJrnl_parsed.csv')
                if self.usnjrnl_parser.parse_usnjrnl(csv_path):
                    results['usnjrnl_csv'] = csv_path
        
        return results


# Example usage
if __name__ == "__main__":
    # Example: Process a disk image
    forensics = WinForensics(
        raw_image_path="disk_image.raw",
        output_dir="forensics_output"
    )
    
    # Process selected artifacts
    results = forensics.process_image(['mft', 'logfile', 'i30', 'usnjrnl'])
    
    print("Processing complete!")
    print("Generated files:")
    for key, path in results.items():
        print(f"  {key}: {path}")
