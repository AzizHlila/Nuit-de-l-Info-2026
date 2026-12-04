package com.namib.explorer.ui.common

import androidx.fragment.app.Fragment
import androidx.fragment.app.activityViewModels
import com.namib.explorer.MainViewModel
import com.namib.explorer.NamibApplication

abstract class StateFragment(layoutId: Int) : Fragment(layoutId) {
    protected val viewModel: MainViewModel by activityViewModels {
        (requireActivity().application as NamibApplication).mainViewModelFactory
    }
}
