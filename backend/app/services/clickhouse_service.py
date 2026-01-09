"""
ClickHouse database connection service.
Handles connection testing and schema extraction.
"""
import clickhouse_connect
from clickhouse_connect.driver.exceptions import ClickHouseError
from typing import Tuple, Optional, List, Dict
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class ClickHouseService:
    """Service for ClickHouse database operations."""
    
    @staticmethod
    def test_connection(
        host: str,
        port: int,
        database: str,
        username: str = "default",
        password: str = "",
        use_ssl: bool = False
    ) -> Tuple[bool, str, Optional[str]]:
        """
        Test connection to a ClickHouse database.
        
        Args:
            host: Database host address
            port: Database port (typically 8123 for HTTP)
            database: Database name
            username: Database username
            password: Database password
            use_ssl: Whether to use SSL/TLS
            
        Returns:
            Tuple of (success: bool, message: str, server_version: Optional[str])
        """
        client = None
        
        try:
            logger.info(f"Testing connection to ClickHouse at {host}:{port}/{database}")
            
            # Create connection
            client = clickhouse_connect.get_client(
                host=host,
                port=port,
                database=database,
                username=username,
                password=password,
                secure=True,  # Always use secure connection
                verify=False,  # Don't verify SSL certificates
                connect_timeout=10,  # 10 second timeout
            )
            
            # Test the connection with a simple query
            result = client.query("SELECT version() as version, currentDatabase() as db")
            
            if result.row_count > 0:
                version = result.first_row[0]
                current_db = result.first_row[1]
                
                logger.info(f"Connection successful. Version: {version}, Database: {current_db}")
                
                return (
                    True,
                    f"Connection acquired successfully to {current_db}",
                    version
                )
            else:
                return (
                    False,
                    "Connection established but could not verify database",
                    None
                )
                
        except ClickHouseError as e:
            error_msg = str(e)
            logger.error(f"ClickHouse error: {error_msg}")
            
            # Parse common errors for user-friendly messages
            if "AUTHENTICATION_FAILED" in error_msg:
                return (False, "Authentication failed. Please check username and password.", None)
            elif "UNKNOWN_DATABASE" in error_msg:
                return (False, f"Database '{database}' does not exist.", None)
            elif "Connection refused" in error_msg:
                return (False, f"Connection refused. Is ClickHouse running on {host}:{port}?", None)
            elif "timed out" in error_msg.lower():
                return (False, f"Connection timed out. Please check host and port.", None)
            else:
                return (False, f"ClickHouse error: {error_msg}", None)
                
        except Exception as e:
            error_msg = str(e)
            logger.error(f"Unexpected error: {error_msg}")
            
            # Handle common network errors
            if "Name or service not known" in error_msg:
                return (False, f"Could not resolve hostname '{host}'. Please check the host address.", None)
            elif "Connection refused" in error_msg:
                return (False, f"Connection refused. Please verify ClickHouse is running on {host}:{port}.", None)
            elif "timed out" in error_msg.lower():
                return (False, "Connection timed out. Please check network connectivity.", None)
            else:
                return (False, f"Connection error: {error_msg}", None)
                
        finally:
            # Clean up connection
            if client:
                try:
                    client.close()
                except Exception:
                    pass
    
    @staticmethod
    def extract_schema(
        host: str,
        port: int,
        database: str,
        username: str = "default",
        password: str = "",
        use_ssl: bool = False
    ) -> Tuple[bool, Optional[List[Dict]], Optional[str]]:
        """
        Extract schema information including table names and DDL.
        
        Args:
            host: Database host address
            port: Database port
            database: Database name
            username: Database username
            password: Database password
            use_ssl: Whether to use SSL/TLS
            
        Returns:
            Tuple of (success: bool, tables: Optional[List[Dict]], error: Optional[str])
            Each table dict contains: name, engine, ddl
        """
        client = None
        
        try:
            logger.info(f"Extracting schema from ClickHouse at {host}:{port}/{database}")
            
            # Create connection
            client = clickhouse_connect.get_client(
                host=host,
                port=port,
                database=database,
                username=username,
                password=password,
                secure=True,  # Always use secure connection
                verify=False,  # Don't verify SSL certificates
                connect_timeout=10,
            )
            
            # Get list of tables with DDL in a single query
            # Filter to only include actual tables, excluding views and materialized views
            tables_query = f"""
                SELECT 
                    name AS table_name,
                    engine,
                    create_table_query
                FROM system.tables 
                WHERE database = '{database}'
                AND engine NOT IN ('View', 'MaterializedView', 'LiveView', 'WindowView')
                ORDER BY name
            """
            
            tables_result = client.query(tables_query)
            
            if tables_result.row_count == 0:
                logger.warning(f"No tables found in database '{database}'")
                return (True, [], None)
            
            tables_info = []
            
            # For each table, get its column information
            for row in tables_result.result_rows:
                table_name = row[0]
                engine = row[1]
                ddl = row[2]
                
                logger.info(f"Extracting schema for table: {table_name}")
                
                # Get column information
                columns_query = f"""
                    SELECT name, type, default_expression, comment
                    FROM system.columns
                    WHERE database = '{database}' AND table = '{table_name}'
                    ORDER BY position
                """
                columns_result = client.query(columns_query)
                
                columns = []
                for col_row in columns_result.result_rows:
                    columns.append({
                        "name": col_row[0],
                        "type": col_row[1],
                        "default": col_row[2] if col_row[2] else None,
                        "comment": col_row[3] if col_row[3] else None
                    })
                
                tables_info.append({
                    "name": table_name,
                    "engine": engine,
                    "column_count": len(columns),
                    "columns": columns,
                    "ddl": ddl
                })
                
                logger.info(f"Successfully extracted schema for {table_name} ({len(columns)} columns)")
            
            logger.info(f"Successfully extracted schema for {len(tables_info)} tables")
            return (True, tables_info, None)
            
        except ClickHouseError as e:
            error_msg = str(e)
            logger.error(f"ClickHouse error during schema extraction: {error_msg}")
            return (False, None, f"ClickHouse error: {error_msg}")
            
        except Exception as e:
            error_msg = str(e)
            logger.error(f"Unexpected error during schema extraction: {error_msg}")
            return (False, None, f"Error: {error_msg}")
            
        finally:
            # Clean up connection
            if client:
                try:
                    client.close()
                except Exception:
                    pass


# Singleton instance
clickhouse_service = ClickHouseService()
