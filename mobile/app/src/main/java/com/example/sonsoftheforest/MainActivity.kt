package com.example.sonsoftheforest

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.ui.Modifier
import com.example.sonsoftheforest.ui.cockpit.CockpitScreen
import com.example.sonsoftheforest.ui.theme.SonsOfTheForestTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            SonsOfTheForestTheme {
                Scaffold(modifier = Modifier.fillMaxSize()) { innerPadding ->
                    CockpitScreen(modifier = Modifier.padding(innerPadding))
                }
            }
        }
    }
}